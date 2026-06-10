/**
 * MockApiClient — the entire backend simulated in memory on the device.
 * Lets the app run end-to-end with zero servers and zero API keys
 * (EXPO_PUBLIC_API_MODE=mock). Uses the same deterministic AI engine and
 * mock vendor dataset as the backend (packages/shared), so behavior matches
 * real mode closely. Data resets when the app restarts.
 */
import {
  structureRepairRequest, generateOutreachDraft, parseVendorReply, rankQuotes,
  searchMockVendors, REQUEST_STATUS_TRANSITIONS, REQUEST_STATUS_LABELS,
  HAS_CJK, detectCategory, detectUrgency, extractBudget, detectChatIntent, cleanRawReply,
  type ChatResponseDTO,
  type RequestStatus, type RankCandidate, type StructureOutput,
  type AuthResponse, type UserDTO, type PropertyDTO, type RepairRequestDTO,
  type RepairPhotoDTO, type OutreachMessageDTO, type QuoteOptionDTO, type AuditLogDTO,
  type PropertyCreateInput, type PropertyUpdateInput, type RepairRequestCreateInput,
  type RepairRequestUpdateInput, type VendorSearchInput, type PasteReplyInput,
  type OutreachChannel, type VendorDTO, type RepairCategory, type UrgencyLevel,
} from "@repairquote/shared";
import type { ApiClient, PhotoUpload, VendorSearchResponse } from "./types";

const now = () => new Date().toISOString();
let seq = 1000;
const uid = (prefix: string) => `${prefix}_${(seq++).toString(36)}${Date.now().toString(36).slice(-4)}`;
const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));

class MockError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface MockUser extends UserDTO { password: string }

interface DB {
  users: MockUser[];
  session: { userId: string } | null;
  properties: PropertyDTO[];
  requests: RepairRequestDTO[];
  photos: RepairPhotoDTO[];
  vendors: VendorDTO[];
  links: Array<{ id: string; repair_request_id: string; vendor_id: string; selected_for_outreach: boolean; search_rank: number }>;
  outreach: OutreachMessageDTO[];
  quotes: QuoteOptionDTO[];
  audit: AuditLogDTO[];
}

function seedDb(): DB {
  const userId = "user_demo";
  const db: DB = {
    users: [{
      id: userId, email: "demo@repairquote.app", full_name: "Dana Demo",
      phone: "+15125551234", created_at: now(), password: "Demo1234!",
    }],
    session: null,
    properties: [], requests: [], photos: [], vendors: [], links: [],
    outreach: [], quotes: [], audit: [],
  };

  db.properties.push(
    {
      id: "prop_1", user_id: userId, property_name: "South Lamar Rental",
      address_line1: "2210 S Lamar Blvd", address_line2: "Unit 4",
      city: "Austin", state: "TX", zip: "78704", latitude: 30.249, longitude: -97.781,
      property_type: "rental", notes: "Tenant: Alex. Text before visiting.",
      access_instructions: "Lockbox code on side gate.", is_default: true,
      created_at: now(), updated_at: now(),
    },
    {
      id: "prop_2", user_id: userId, property_name: "Family Home",
      address_line1: "98 Greenwood Ave", address_line2: null,
      city: "Seattle", state: "WA", zip: "98103", latitude: 47.69, longitude: -122.355,
      property_type: "single_family", notes: null, access_instructions: null,
      is_default: false, created_at: now(), updated_at: now(),
    }
  );

  // One demo request mid-flow so Home/History have content on first launch.
  db.requests.push({
    id: "req_demo", user_id: userId, property_id: "prop_1",
    repair_category: "plumbing",
    problem_description: "The kitchen sink is leaking under the cabinet. Water pools every time we run the faucet. Started three days ago.",
    urgency: "high",
    preferred_time_windows: ["Friday afternoon", "Saturday morning"],
    flexible_schedule: false, budget_min: 100, budget_max: 400,
    contact_name: "Dana Demo", contact_email: "demo@repairquote.app",
    contact_phone: "+15125551234", contact_preference: "sms",
    status: "structured",
    ai_issue_summary: "Plumbing issue: kitchen sink leaking under the cabinet, water pooling when the faucet runs.",
    ai_suggested_vendor_type: "Licensed plumber",
    ai_search_terms: ["plumber", "leak repair", "plumber Austin TX"],
    ai_missing_details: ["Photos of the P-trap area would help vendors estimate."],
    ai_risk_flags: ["Active water leak may cause cabinet damage. Consider shutting off the supply valve."],
    created_at: now(), updated_at: now(),
  });

  return db;
}

let db = seedDb();

function requireSession(): string {
  if (!db.session) throw new MockError(401, "Not signed in");
  return db.session.userId;
}

function getRequestOr404(id: string, userId: string): RepairRequestDTO {
  const r = db.requests.find((x) => x.id === id && x.user_id === userId);
  if (!r) throw new MockError(404, "Repair request not found");
  return r;
}

function transition(r: RepairRequestDTO, to: RequestStatus, actor: string) {
  if (r.status === to) return;
  const allowed = REQUEST_STATUS_TRANSITIONS[r.status] ?? [];
  if (!allowed.includes(to)) throw new MockError(409, `Illegal status transition: ${r.status} -> ${to}`);
  pushAudit(r.user_id, r.id, actor, "status_transition", "repair_request", r.id, { status: r.status }, { status: to });
  r.status = to;
  r.updated_at = now();
}

function pushAudit(
  userId: string | null, requestId: string | null, actor: string, action: string,
  entityType: string, entityId: string | null, before?: unknown, after?: unknown
) {
  db.audit.push({
    id: uid("audit"), user_id: userId, repair_request_id: requestId,
    actor, action, entity_type: entityType, entity_id: entityId,
    before_json: before !== undefined ? JSON.stringify(before) : null,
    after_json: after !== undefined ? JSON.stringify(after) : null,
    created_at: now(),
  });
}

function attachRelations(r: RepairRequestDTO): RepairRequestDTO {
  return {
    ...r,
    property: db.properties.find((p) => p.id === r.property_id),
    photos: db.photos.filter((p) => p.repair_request_id === r.id),
  };
}

function vendorOf(id: string): VendorDTO | undefined {
  return db.vendors.find((v) => v.id === id);
}

export class MockApiClient implements ApiClient {
  readonly mode = "mock" as const;

  // ---- auth ----------------------------------------------------------------
  async signup(input: { email: string; password: string; full_name: string; phone?: string | null }): Promise<AuthResponse> {
    await delay();
    if (db.users.some((u) => u.email === input.email.toLowerCase())) {
      throw new MockError(400, "An account with this email already exists");
    }
    if (input.password.length < 8) throw new MockError(400, "Password must be at least 8 characters");
    const user: MockUser = {
      id: uid("user"), email: input.email.toLowerCase(), full_name: input.full_name,
      phone: input.phone ?? null, created_at: now(), password: input.password,
    };
    db.users.push(user);
    db.session = { userId: user.id };
    const { password: _p, ...dto } = user;
    return { token: `mock-token-${user.id}`, user: dto };
  }

  async login(input: { email: string; password: string }): Promise<AuthResponse> {
    await delay();
    const user = db.users.find((u) => u.email === input.email.toLowerCase() && u.password === input.password);
    if (!user) throw new MockError(401, "Invalid email or password");
    db.session = { userId: user.id };
    const { password: _p, ...dto } = user;
    return { token: `mock-token-${user.id}`, user: dto };
  }

  async logout() { db.session = null; }

  async forgotPassword(_email: string) {
    await delay();
    return { message: "If an account exists for this email, reset instructions will be sent." };
  }

  async me(): Promise<UserDTO> {
    await delay(120);
    const user = db.users.find((u) => u.id === requireSession());
    if (!user) throw new MockError(401, "Session expired");
    const { password: _p, ...dto } = user;
    return dto;
  }

  async updateMe(input: { full_name?: string; phone?: string | null }): Promise<UserDTO> {
    await delay();
    const user = db.users.find((u) => u.id === requireSession())!;
    if (input.full_name) user.full_name = input.full_name;
    if (input.phone !== undefined) user.phone = input.phone;
    const { password: _p, ...dto } = user;
    return dto;
  }

  async deleteMe() {
    await delay();
    const userId = requireSession();
    // Full local wipe + a fresh anonymized audit entry, mirroring the backend.
    db.properties = db.properties.filter((p) => p.user_id !== userId);
    const reqIds = db.requests.filter((r) => r.user_id === userId).map((r) => r.id);
    db.requests = db.requests.filter((r) => r.user_id !== userId);
    db.photos = db.photos.filter((p) => !reqIds.includes(p.repair_request_id));
    db.outreach = db.outreach.filter((o) => !reqIds.includes(o.repair_request_id));
    db.quotes = db.quotes.filter((q) => !reqIds.includes(q.repair_request_id));
    db.links = db.links.filter((l) => !reqIds.includes(l.repair_request_id));
    db.users = db.users.filter((u) => u.id !== userId);
    db.session = null;
    pushAudit(userId, null, "user", "delete_account_anonymized", "user", userId, undefined, { anonymized: true });
  }

  async exportData() {
    await delay();
    const userId = requireSession();
    return {
      exported_at: now(),
      user: await this.me(),
      properties: db.properties.filter((p) => p.user_id === userId),
      repair_requests: db.requests.filter((r) => r.user_id === userId),
      outreach_messages: db.outreach,
      quote_options: db.quotes,
    };
  }

  // ---- properties ----------------------------------------------------------
  async listProperties() {
    await delay(200);
    const userId = requireSession();
    return db.properties
      .filter((p) => p.user_id === userId)
      .sort((a, b) => Number(b.is_default) - Number(a.is_default));
  }

  async createProperty(input: PropertyCreateInput): Promise<PropertyDTO> {
    await delay();
    const userId = requireSession();
    if (input.is_default) db.properties.forEach((p) => { if (p.user_id === userId) p.is_default = false; });
    const property: PropertyDTO = {
      id: uid("prop"), user_id: userId,
      property_name: input.property_name,
      address_line1: input.address_line1, address_line2: input.address_line2 ?? null,
      city: input.city, state: input.state.toUpperCase(), zip: input.zip,
      latitude: input.latitude ?? null, longitude: input.longitude ?? null,
      property_type: input.property_type, notes: input.notes ?? null,
      access_instructions: input.access_instructions ?? null,
      is_default: input.is_default ?? db.properties.filter((p) => p.user_id === userId).length === 0,
      created_at: now(), updated_at: now(),
    };
    db.properties.push(property);
    return property;
  }

  async getProperty(id: string) {
    await delay(120);
    const userId = requireSession();
    const p = db.properties.find((x) => x.id === id && x.user_id === userId);
    if (!p) throw new MockError(404, "Property not found");
    return p;
  }

  async updateProperty(id: string, input: PropertyUpdateInput) {
    await delay();
    const p = await this.getProperty(id);
    if (input.is_default) db.properties.forEach((x) => { if (x.user_id === p.user_id) x.is_default = false; });
    Object.assign(p, {
      ...input,
      state: input.state ? input.state.toUpperCase() : p.state,
      updated_at: now(),
    });
    return p;
  }

  async deleteProperty(id: string) {
    await delay();
    const p = await this.getProperty(id);
    const active = db.requests.some(
      (r) => r.property_id === id && !["closed", "cancelled"].includes(r.status)
    );
    if (active) throw new MockError(400, "This property has active repair requests. Close or cancel them first.");
    db.properties = db.properties.filter((x) => x.id !== p.id);
  }

  // ---- repair requests -------------------------------------------------------
  async listRequests(filters?: { property_id?: string; category?: string; status?: string }) {
    await delay(200);
    const userId = requireSession();
    return db.requests
      .filter((r) =>
        r.user_id === userId &&
        (!filters?.property_id || r.property_id === filters.property_id) &&
        (!filters?.category || r.repair_category === filters.category) &&
        (!filters?.status || r.status === filters.status)
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(attachRelations);
  }

  async createRequest(input: RepairRequestCreateInput): Promise<RepairRequestDTO> {
    await delay();
    const userId = requireSession();
    const property = db.properties.find((p) => p.id === input.property_id && p.user_id === userId);
    if (!property) throw new MockError(400, "Property not found");
    const request: RepairRequestDTO = {
      id: uid("req"), user_id: userId, property_id: input.property_id,
      repair_category: input.repair_category, problem_description: input.problem_description,
      urgency: input.urgency, preferred_time_windows: input.preferred_time_windows ?? [],
      flexible_schedule: input.flexible_schedule ?? false,
      budget_min: input.budget_min ?? null, budget_max: input.budget_max ?? null,
      contact_name: input.contact_name, contact_email: input.contact_email,
      contact_phone: input.contact_phone ?? null, contact_preference: input.contact_preference,
      status: "submitted",
      ai_issue_summary: null, ai_suggested_vendor_type: null,
      ai_search_terms: [], ai_missing_details: [], ai_risk_flags: [],
      created_at: now(), updated_at: now(),
    };
    db.requests.push(request);
    pushAudit(userId, request.id, "user", "create_repair_request", "repair_request", request.id);
    return attachRelations(request);
  }

  async getRequest(id: string) {
    await delay(150);
    return attachRelations(getRequestOr404(id, requireSession()));
  }

  async updateRequest(id: string, input: RepairRequestUpdateInput) {
    await delay();
    const r = getRequestOr404(id, requireSession());
    if (input.status) transition(r, input.status as RequestStatus, "user");
    if (input.repair_category) r.repair_category = input.repair_category;
    if (input.problem_description) r.problem_description = input.problem_description;
    if (input.urgency) r.urgency = input.urgency;
    if (input.preferred_time_windows) r.preferred_time_windows = input.preferred_time_windows;
    if (input.flexible_schedule !== undefined) r.flexible_schedule = input.flexible_schedule;
    if (input.budget_min !== undefined) r.budget_min = input.budget_min ?? null;
    if (input.budget_max !== undefined) r.budget_max = input.budget_max ?? null;
    if (input.ai_issue_summary !== undefined) r.ai_issue_summary = input.ai_issue_summary ?? null;
    if (input.ai_suggested_vendor_type !== undefined) r.ai_suggested_vendor_type = input.ai_suggested_vendor_type ?? null;
    r.updated_at = now();
    return attachRelations(r);
  }

  async deleteRequest(id: string) {
    await delay();
    const r = getRequestOr404(id, requireSession());
    db.requests = db.requests.filter((x) => x.id !== r.id);
    db.outreach = db.outreach.filter((o) => o.repair_request_id !== r.id);
    db.quotes = db.quotes.filter((q) => q.repair_request_id !== r.id);
    db.links = db.links.filter((l) => l.repair_request_id !== r.id);
  }

  // ---- photos ----------------------------------------------------------------
  async uploadPhoto(requestId: string, photo: PhotoUpload): Promise<RepairPhotoDTO> {
    await delay();
    const r = getRequestOr404(requestId, requireSession());
    const existing = db.photos.filter((p) => p.repair_request_id === r.id);
    if (existing.length >= 5) throw new MockError(400, "Maximum 5 photos per request");
    const row: RepairPhotoDTO = {
      id: uid("photo"), repair_request_id: r.id,
      file_url: photo.uri, // local device URI in mock mode
      file_name: photo.name, mime_type: photo.mimeType, created_at: now(),
    };
    db.photos.push(row);
    return row;
  }

  async deletePhoto(photoId: string) {
    await delay(120);
    db.photos = db.photos.filter((p) => p.id !== photoId);
  }

  // ---- AI ----------------------------------------------------------------------
  async aiStructure(requestId: string) {
    await delay(900); // simulate AI thinking
    const userId = requireSession();
    const r = getRequestOr404(requestId, userId);
    const property = db.properties.find((p) => p.id === r.property_id)!;
    const output: StructureOutput = structureRepairRequest({
      repair_category: r.repair_category as RepairCategory,
      problem_description: r.problem_description,
      urgency: r.urgency as UrgencyLevel,
      photo_count: db.photos.filter((p) => p.repair_request_id === r.id).length,
      city: property.city, state: property.state, zip: property.zip,
    });
    r.ai_issue_summary = output.issue_summary;
    r.ai_suggested_vendor_type = output.suggested_vendor_type;
    r.ai_search_terms = output.search_terms;
    r.ai_missing_details = output.missing_details;
    r.ai_risk_flags = output.risk_flags;
    r.repair_category = output.normalized_category;
    if (r.status === "submitted") transition(r, "structured", "ai");
    pushAudit(userId, r.id, "ai", "ai_structure", "repair_request", r.id, undefined, output);
    return { ...attachRelations(r), ai_output: output };
  }

  async searchVendors(input: VendorSearchInput): Promise<VendorSearchResponse> {
    await delay(700);
    const userId = requireSession();
    const results = searchMockVendors({
      category: input.category, city: input.city, state: input.state,
      latitude: input.latitude, longitude: input.longitude,
    });
    const vendors: VendorDTO[] = results.map((v, i) => {
      let vendor = db.vendors.find((x) => x.source_id === v.source_id);
      if (!vendor) {
        vendor = {
          id: uid("vendor"), name: v.name, category: v.category,
          phone: v.phone, email: v.email, website: v.website,
          address: v.address, city: v.city, state: v.state, zip: v.zip,
          latitude: v.latitude, longitude: v.longitude,
          rating: v.rating, review_count: v.review_count,
          source: "mock", source_id: v.source_id,
          distance_miles: v.distance_miles, consent_status: v.consent_status,
        };
        db.vendors.push(vendor);
      }
      if (input.repair_request_id) {
        const exists = db.links.find(
          (l) => l.repair_request_id === input.repair_request_id && l.vendor_id === vendor!.id
        );
        if (!exists) {
          db.links.push({
            id: uid("link"), repair_request_id: input.repair_request_id,
            vendor_id: vendor.id, selected_for_outreach: false, search_rank: i + 1,
          });
        }
      }
      return { ...vendor, search_rank: i + 1 };
    });

    if (input.repair_request_id) {
      const r = getRequestOr404(input.repair_request_id, userId);
      if (r.status === "structured") transition(r, "vendors_found", "system");
    }
    return {
      provider: "mock",
      disclaimer: "Demo data. These are fictional vendors for testing.",
      vendors,
    };
  }

  async selectVendors(requestId: string, vendorIds: string[]) {
    await delay(150);
    db.links.forEach((l) => {
      if (l.repair_request_id === requestId) l.selected_for_outreach = vendorIds.includes(l.vendor_id);
    });
  }

  async aiGenerateOutreach(requestId: string, vendorIds: string[], channel: OutreachChannel) {
    await delay(900);
    const userId = requireSession();
    const r = getRequestOr404(requestId, userId);
    const property = db.properties.find((p) => p.id === r.property_id)!;
    const drafts: OutreachMessageDTO[] = [];

    for (const vendorId of vendorIds) {
      const vendor = vendorOf(vendorId);
      if (!vendor) continue;
      const draft = generateOutreachDraft({
        issue_summary: r.ai_issue_summary ?? r.problem_description.slice(0, 200),
        city: property.city, state: property.state,
        preferred_time_windows: r.preferred_time_windows,
        budget_min: r.budget_min, budget_max: r.budget_max,
        vendor_name: vendor.name, channel,
        contact_name: r.contact_name.split(" ")[0] ?? null,
      });
      let msg = db.outreach.find((o) => o.repair_request_id === r.id && o.vendor_id === vendorId);
      if (msg) {
        msg.channel = draft.channel;
        msg.subject = draft.subject ?? null;
        msg.message_body = draft.body;
        msg.updated_at = now();
      } else {
        msg = {
          id: uid("out"), repair_request_id: r.id, vendor_id: vendorId,
          channel: draft.channel, subject: draft.subject ?? null,
          message_body: draft.body, status: "draft",
          raw_reply: null, parsed_quote_min: null, parsed_quote_max: null,
          parsed_quote_amount: null, parsed_availability: null, parsed_conditions: null,
          parsed_needs_more_info: false, parsed_declined: false, confidence_score: null,
          sent_at: null, replied_at: null, created_at: now(), updated_at: now(),
        };
        db.outreach.push(msg);
      }
      const link = db.links.find((l) => l.repair_request_id === r.id && l.vendor_id === vendorId);
      if (link) link.selected_for_outreach = true;
      drafts.push({ ...msg, vendor });
    }

    if (r.status === "vendors_found") transition(r, "outreach_drafted", "ai");
    pushAudit(userId, r.id, "ai", "ai_generate_outreach", "outreach_message", null, undefined, { count: drafts.length });
    return { drafts };
  }

  async listOutreach(requestId: string) {
    await delay(150);
    getRequestOr404(requestId, requireSession());
    return db.outreach
      .filter((o) => o.repair_request_id === requestId)
      .map((o) => ({ ...o, vendor: vendorOf(o.vendor_id) }));
  }

  async updateOutreach(id: string, patch: { message_body?: string; channel?: OutreachChannel }) {
    await delay();
    const o = db.outreach.find((x) => x.id === id);
    if (!o) throw new MockError(404, "Outreach message not found");
    if (patch.message_body !== undefined) o.message_body = patch.message_body;
    if (patch.channel) o.channel = patch.channel;
    o.updated_at = now();
    return { ...o, vendor: vendorOf(o.vendor_id) };
  }

  async markSent(id: string) {
    await delay();
    const o = db.outreach.find((x) => x.id === id);
    if (!o) throw new MockError(404, "Outreach message not found");
    o.status = "manually_sent";
    o.sent_at = now();
    const r = db.requests.find((x) => x.id === o.repair_request_id);
    if (r && r.status === "outreach_drafted") transition(r, "outreach_in_progress", "user");
    pushAudit(r?.user_id ?? null, o.repair_request_id, "user", "mark_sent_manually", "outreach_message", o.id);
    return { ...o, vendor: vendorOf(o.vendor_id) };
  }

  async pasteReply(id: string, input: PasteReplyInput) {
    await delay();
    const o = db.outreach.find((x) => x.id === id);
    if (!o) throw new MockError(404, "Outreach message not found");
    o.raw_reply = input.raw_reply;
    o.replied_at = input.replied_at ?? now();
    o.updated_at = now();
    return { ...o, vendor: vendorOf(o.vendor_id) };
  }

  async aiParseReply(outreachId: string) {
    await delay(800);
    const o = db.outreach.find((x) => x.id === outreachId);
    if (!o) throw new MockError(404, "Outreach message not found");
    if (!o.raw_reply) throw new MockError(400, "No reply pasted yet");
    const parsed = parseVendorReply(o.raw_reply);
    o.parsed_quote_min = parsed.quote_min;
    o.parsed_quote_max = parsed.quote_max;
    o.parsed_quote_amount = parsed.quote_amount;
    o.parsed_availability = parsed.availability;
    o.parsed_conditions = parsed.conditions;
    o.parsed_needs_more_info = parsed.needs_more_info;
    o.parsed_declined = parsed.declined;
    o.confidence_score = parsed.confidence_score;
    o.status = "replied";
    const r = db.requests.find((x) => x.id === o.repair_request_id);
    if (r && ["outreach_drafted", "outreach_in_progress"].includes(r.status)) {
      transition(r, "replies_received", "ai");
    }
    pushAudit(r?.user_id ?? null, o.repair_request_id, "ai", "ai_parse_reply", "outreach_message", o.id, undefined, parsed);
    return { outreach: { ...o, vendor: vendorOf(o.vendor_id) } };
  }

  async patchParsed(id: string, patch: Record<string, unknown>) {
    await delay();
    const o = db.outreach.find((x) => x.id === id);
    if (!o) throw new MockError(404, "Outreach message not found");
    Object.assign(o, patch, { confidence_score: 1, status: "replied", updated_at: now() });
    return { ...o, vendor: vendorOf(o.vendor_id) };
  }

  async aiRankQuotes(requestId: string) {
    await delay(900);
    const userId = requireSession();
    const r = getRequestOr404(requestId, userId);
    const replied = db.outreach.filter((o) => o.repair_request_id === r.id && o.status === "replied");
    if (replied.length === 0) throw new MockError(400, "No parsed replies yet");

    const candidates: RankCandidate[] = replied.map((m) => {
      const vendor = vendorOf(m.vendor_id);
      return {
        vendor_id: m.vendor_id, vendor_name: vendor?.name ?? "Vendor",
        outreach_message_id: m.id,
        quote_min: m.parsed_quote_min, quote_max: m.parsed_quote_max, quote_amount: m.parsed_quote_amount,
        availability: m.parsed_availability, conditions: m.parsed_conditions,
        rating: vendor?.rating ?? null, distance_miles: vendor?.distance_miles ?? null,
        response_hours: m.sent_at && m.replied_at
          ? Math.max(0, (new Date(m.replied_at).getTime() - new Date(m.sent_at).getTime()) / 3_600_000)
          : null,
        declined: m.parsed_declined, confidence_score: m.confidence_score,
      };
    });
    const ranking = rankQuotes(candidates);

    db.quotes = db.quotes.filter((q) => q.repair_request_id !== r.id || q.status === "selected");
    const quotes: QuoteOptionDTO[] = ranking.ranked_options.map((opt) => {
      const q: QuoteOptionDTO = {
        id: uid("quote"), repair_request_id: r.id, vendor_id: opt.vendor_id,
        outreach_message_id: opt.outreach_message_id,
        quote_min: opt.quote_min, quote_max: opt.quote_max, quote_amount: opt.quote_amount,
        availability: opt.availability, conditions: opt.conditions,
        score: opt.score, recommendation_reason: opt.recommendation_reason,
        risk_note: opt.risk_note, status: "candidate", created_at: now(),
        vendor: vendorOf(opt.vendor_id),
      };
      db.quotes.push(q);
      return q;
    });

    if (r.status === "replies_received") transition(r, "quotes_ranked", "ai");
    pushAudit(userId, r.id, "ai", "ai_rank_quotes", "quote_option", null, undefined, { total: quotes.length });
    return { quotes, top3: quotes.slice(0, 3) };
  }

  async listQuotes(requestId: string) {
    await delay(150);
    getRequestOr404(requestId, requireSession());
    return db.quotes
      .filter((q) => q.repair_request_id === requestId)
      .sort((a, b) => b.score - a.score)
      .map((q) => ({ ...q, vendor: vendorOf(q.vendor_id) }));
  }

  async selectQuote(quoteId: string) {
    await delay();
    const q = db.quotes.find((x) => x.id === quoteId);
    if (!q) throw new MockError(404, "Quote not found");
    db.quotes.forEach((x) => {
      if (x.repair_request_id === q.repair_request_id && x.status === "selected") x.status = "candidate";
    });
    q.status = "selected";
    const r = db.requests.find((x) => x.id === q.repair_request_id);
    if (r && r.status === "quotes_ranked") transition(r, "vendor_selected", "user");
    pushAudit(r?.user_id ?? null, q.repair_request_id, "user", "select_vendor", "quote_option", q.id);
    return { ...q, vendor: vendorOf(q.vendor_id) };
  }

  async listAudit(requestId: string) {
    await delay(150);
    getRequestOr404(requestId, requireSession());
    return db.audit.filter((a) => a.repair_request_id === requestId);
  }

  // ---- natural-language assistant -------------------------------------------
  // Mirrors the backend POST /chat orchestrator so the assistant works fully
  // offline: one message can create a request, structure it, find vendors and
  // draft outreach; later messages parse replies, rank quotes and select.
  async chat(message: string, repairRequestId?: string | null): Promise<ChatResponseDTO> {
    await delay(500);
    const userId = requireSession();
    const text = message.trim();
    if (!text) throw new MockError(400, "message is required");
    const zh = HAS_CJK.test(text);

    let active = repairRequestId
      ? db.requests.find((r) => r.id === repairRequestId && r.user_id === userId) ?? null
      : null;
    if (!active) {
      active = db.requests
        .filter((r) => r.user_id === userId && !["closed", "cancelled"].includes(r.status))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0] ?? null;
    }
    const drafts = active
      ? db.outreach
          .filter((o) => o.repair_request_id === active!.id)
          .map((o) => ({ ...o, vendor: vendorOf(o.vendor_id) }))
      : [];

    const intent = detectChatIntent(
      text,
      active ? { hasDrafts: drafts.length > 0, vendorNames: drafts.map((d) => d.vendor?.name ?? "") } : null
    );

    if (intent === "help" || intent === "clarify") {
      const reply = zh
        ? "你好！直接用一句话告诉我要修什么，我会自动：① 整理问题 → ② 搜索附近商家 → ③ 生成询价草稿。\n把商家的回复粘贴给我即可解析报价；说「对比报价」得到 Top 3，说「选择 1」选定商家。\n\n试试：「厨房水龙头一直漏水，比较急，预算 100-300」"
        : 'Hi! Describe the repair in one sentence and I\'ll structure it, find vendors and draft outreach. Paste vendor replies here to parse quotes, say "compare quotes" for a Top 3, and "select 1" to pick a vendor.';
      return { intent: "help", repair_request_id: active?.id ?? null, reply, data: {} };
    }

    if (intent === "status") {
      if (!active) {
        return {
          intent, repair_request_id: null,
          reply: zh ? "目前没有进行中的维修请求。直接描述一个新问题即可开始。" : "No repair request in progress. Just describe a new issue to get started.",
          data: {},
        };
      }
      const replied = drafts.filter((d) => d.status === "replied").length;
      const quotes = db.quotes.filter((q) => q.repair_request_id === active.id).length;
      const label = REQUEST_STATUS_LABELS[active.status] ?? active.status;
      const reply = zh
        ? `当前请求：${active.ai_issue_summary ?? active.problem_description.slice(0, 80)}\n状态：${label}\n询价草稿 ${drafts.length} 份 · 已收到回复 ${replied} 条 · 报价方案 ${quotes} 个`
        : `Current request: ${active.ai_issue_summary ?? active.problem_description.slice(0, 80)}\nStatus: ${label}\n${drafts.length} drafts · ${replied} replies · ${quotes} quote options`;
      return { intent, repair_request_id: active.id, reply, data: { request: attachRelations(active), drafts } };
    }

    if (intent === "reply" && active) {
      const target =
        drafts.find((d) => d.vendor && text.toLowerCase().includes(d.vendor.name.toLowerCase())) ??
        drafts.find((d) => !d.raw_reply) ??
        drafts[0];
      if (!target) {
        return {
          intent, repair_request_id: active.id,
          reply: zh ? "这个请求还没有询价草稿，先描述问题生成草稿吧。" : "No outreach drafts on this request yet.",
          data: {},
        };
      }
      await this.pasteReply(target.id, { raw_reply: cleanRawReply(text) });
      const { outreach } = await this.aiParseReply(target.id);
      const parsed = parseVendorReply(outreach.raw_reply ?? "");
      const priceText =
        outreach.parsed_quote_min != null && outreach.parsed_quote_max != null
          ? `$${outreach.parsed_quote_min} - $${outreach.parsed_quote_max}`
          : outreach.parsed_quote_amount != null
            ? `$${outreach.parsed_quote_amount}`
            : null;
      const reply = zh
        ? [
            `已记录「${outreach.vendor?.name}」的回复并完成解析：`,
            outreach.parsed_declined ? "对方婉拒了这单。" : priceText ? `报价：${priceText}` : "未识别出明确价格，建议人工确认。",
            outreach.parsed_availability ? `可上门时间:${outreach.parsed_availability}` : "",
            "",
            "继续粘贴其他商家的回复，或者说「对比报价」。",
          ].filter(Boolean).join("\n")
        : [
            `Recorded and parsed the reply from "${outreach.vendor?.name}":`,
            outreach.parsed_declined ? "The vendor declined." : priceText ? `Quote: ${priceText}` : "No clear price found — please verify.",
            outreach.parsed_availability ? `Availability: ${outreach.parsed_availability}` : "",
            "",
            'Paste more replies, or say "compare quotes".',
          ].filter(Boolean).join("\n");
      return { intent, repair_request_id: active.id, reply, data: { outreach, parsed } };
    }

    if (intent === "rank") {
      if (!active) {
        return {
          intent, repair_request_id: null,
          reply: zh ? "还没有进行中的请求，先描述一个维修问题吧。" : "No active request yet — describe a repair first.",
          data: {},
        };
      }
      let ranked: { quotes: QuoteOptionDTO[]; top3: QuoteOptionDTO[] };
      try {
        ranked = await this.aiRankQuotes(active.id);
      } catch {
        return {
          intent, repair_request_id: active.id,
          reply: zh
            ? "还没有收到任何商家回复。把草稿发给商家，收到回复后直接粘贴给我即可。"
            : "No vendor replies yet. Send the drafts, then paste replies here.",
          data: {},
        };
      }
      if (ranked.quotes.length === 0) {
        return {
          intent, repair_request_id: active.id,
          reply: zh ? "目前的回复里没有可用报价，再收集几条回复试试。" : "No usable quotes among the replies yet.",
          data: {},
        };
      }
      const lines = ranked.top3.map((q, i) => {
        const price = q.quote_min != null && q.quote_max != null ? `$${q.quote_min}-$${q.quote_max}` : q.quote_amount != null ? `$${q.quote_amount}` : "?";
        return `${i + 1}. ${q.vendor?.name ?? q.vendor_id} · ${price} · ${zh ? "综合得分" : "score"} ${(q.score * 100).toFixed(0)}`;
      });
      const reply = zh
        ? [`已对 ${ranked.quotes.length} 条报价完成排序：`, ...lines, "", "说「选择 1」即可选定第 1 名。报价均为估算，最终价格以上门检查为准。"].join("\n")
        : [`Ranked ${ranked.quotes.length} quotes:`, ...lines, "", 'Say "select 1" to pick #1. Quotes are estimates.'].join("\n");
      return { intent, repair_request_id: active.id, reply, data: ranked };
    }

    if (intent === "select") {
      if (!active) {
        return { intent, repair_request_id: null, reply: zh ? "还没有进行中的请求。" : "No active request.", data: {} };
      }
      const n = Number(text.match(/(\d)/)?.[1] ?? 1);
      const options = await this.listQuotes(active.id);
      if (options.length === 0) {
        return {
          intent, repair_request_id: active.id,
          reply: zh ? "还没有报价方案，先说「对比报价」生成排名。" : 'No quote options yet — say "compare quotes" first.',
          data: {},
        };
      }
      const chosen = options[Math.min(Math.max(n, 1), options.length) - 1];
      const quote = await this.selectQuote(chosen.id);
      const reply = zh
        ? `已选定「${quote.vendor?.name}」。接下来：与商家确认最终价格与上门时间，此时再提供完整地址${quote.vendor?.phone ? `（电话：${quote.vendor.phone}）` : ""}，完工后核对收费。`
        : `Selected "${quote.vendor?.name}". Next: confirm final price and visit time, share the full address only now${quote.vendor?.phone ? ` (phone: ${quote.vendor.phone})` : ""}, and verify the final charge.`;
      return { intent, repair_request_id: active.id, reply, data: { quote } };
    }

    // ---- new repair request -> full pipeline in one turn ----------------------
    const user = db.users.find((u) => u.id === userId)!;
    const property = db.properties
      .filter((p) => p.user_id === userId)
      .sort((a, b) => Number(b.is_default) - Number(a.is_default))[0];
    if (!property) {
      return {
        intent: "clarify", repair_request_id: null,
        reply: zh ? "请先在「Properties」里添加一处房产，我才能为你搜索附近的商家。" : "Please add a property first so I can search nearby vendors.",
        data: {},
      };
    }

    const budget = extractBudget(text);
    const created = await this.createRequest({
      property_id: property.id,
      repair_category: detectCategory(text),
      problem_description: text,
      urgency: detectUrgency(text),
      preferred_time_windows: [],
      flexible_schedule: true,
      budget_min: budget.min,
      budget_max: budget.max,
      contact_name: user.full_name,
      contact_email: user.email,
      contact_phone: user.phone,
      contact_preference: "sms",
    });
    const structured = await this.aiStructure(created.id);
    const structure = structured.ai_output;

    const search = await this.searchVendors({
      repair_request_id: created.id,
      category: structure.normalized_category,
      search_terms: structure.search_terms,
      city: property.city, state: property.state, zip: property.zip,
      latitude: property.latitude, longitude: property.longitude,
      radius_miles: 25,
    });
    const targets = search.vendors.slice(0, 3);
    const { drafts: newDrafts } = targets.length > 0
      ? await this.aiGenerateOutreach(created.id, targets.map((v) => v.id), "sms_draft")
      : { drafts: [] as OutreachMessageDTO[] };

    const finalRow = await this.getRequest(created.id);
    const reply = zh
      ? [
          "已为你完成整个询价准备流程：",
          "",
          `问题整理：${structure.issue_summary}`,
          `建议师傅类型：${structure.suggested_vendor_type} · 紧急程度：${created.urgency}`,
          ...(structure.risk_flags.length > 0 ? [`风险提示：${structure.risk_flags[0]}`] : []),
          `找到 ${search.vendors.length} 家商家（演示数据），已为评分最高的 ${newDrafts.length} 家生成询价草稿。`,
          "",
          "下一步：复制草稿发送给商家；收到回复后直接粘贴给我，我会自动解析报价。",
        ].join("\n")
      : [
          "Your quote-gathering workflow is ready:",
          "",
          `Summary: ${structure.issue_summary}`,
          `Suggested vendor: ${structure.suggested_vendor_type} · Urgency: ${created.urgency}`,
          ...(structure.risk_flags.length > 0 ? [`Risk: ${structure.risk_flags[0]}`] : []),
          `Found ${search.vendors.length} vendors (demo data); drafted outreach for the top ${newDrafts.length}.`,
          "",
          "Next: copy a draft and send it to the vendor. Paste replies here and I'll parse the quotes.",
        ].join("\n");

    return {
      intent: "new_request",
      repair_request_id: created.id,
      reply,
      data: {
        request: finalRow,
        structure,
        vendors: search.vendors,
        drafts: newDrafts,
        vendor_disclaimer: search.disclaimer,
      },
    };
  }
}

/** Test hook: reset the in-memory database. */
export function resetMockDb() {
  db = seedDb();
}

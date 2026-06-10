/**
 * Seed script — demo user, properties, repair requests, vendors, outreach,
 * parsed replies and quote options so every screen has data immediately.
 *
 * Demo login (also give these to App Review):
 *   email:    demo@repairquote.app
 *   password: Demo1234!
 */
import bcrypt from "bcryptjs";
import { PrismaClient, type Vendor } from "@prisma/client";
import { MOCK_VENDORS, parseVendorReply, rankQuotes, type RankCandidate } from "@repairquote/shared";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding RepairQuote AI demo data...");

  // ---- demo user -----------------------------------------------------------
  const password_hash = await bcrypt.hash("Demo1234!", 10);
  const user = await prisma.user.upsert({
    where: { email: "demo@repairquote.app" },
    update: {},
    create: {
      email: "demo@repairquote.app",
      password_hash,
      full_name: "Dana Demo",
      phone: "+15125551234",
    },
  });

  // ---- 3 properties ---------------------------------------------------------
  const propertyData = [
    { property_name: "South Lamar Rental", address_line1: "2210 S Lamar Blvd", address_line2: "Unit 4", city: "Austin", state: "TX", zip: "78704", property_type: "rental", is_default: true, latitude: 30.249, longitude: -97.781, notes: "Tenant: Alex. Text before visiting.", access_instructions: "Lockbox code 4821 on the side gate." },
    { property_name: "Mueller Condo", address_line1: "4600 Mueller Blvd", address_line2: null, city: "Austin", state: "TX", zip: "78723", property_type: "condo", is_default: false, latitude: 30.3, longitude: -97.705, notes: null, access_instructions: null },
    { property_name: "Family Home", address_line1: "98 Greenwood Ave", address_line2: null, city: "Seattle", state: "WA", zip: "98103", property_type: "single_family", is_default: false, latitude: 47.69, longitude: -122.355, notes: "Primary residence.", access_instructions: null },
  ];
  const properties = [];
  for (const p of propertyData) {
    const existing = await prisma.property.findFirst({ where: { user_id: user.id, property_name: p.property_name } });
    properties.push(existing ?? (await prisma.property.create({ data: { ...p, user_id: user.id } })));
  }

  // ---- 20+ vendors ----------------------------------------------------------
  const vendors: Vendor[] = [];
  for (const v of MOCK_VENDORS) {
    vendors.push(
      await prisma.vendor.upsert({
        where: { source_source_id: { source: "mock", source_id: v.source_id } },
        update: {},
        create: {
          name: v.name, category: v.category, phone: v.phone, email: v.email,
          website: v.website, address: v.address, city: v.city, state: v.state,
          zip: v.zip, latitude: v.latitude, longitude: v.longitude,
          rating: v.rating, review_count: v.review_count,
          source: "mock", source_id: v.source_id,
          distance_miles: Math.round((2 + (v.source_id.length % 10)) * 10) / 10,
          consent_status: v.consent_status,
        },
      })
    );
  }
  const atxPlumbers = vendors.filter((v) => v.city === "Austin" && v.category === "plumbing");
  const atxElectricians = vendors.filter((v) => v.city === "Austin" && v.category === "electrical");
  const atxHandy = vendors.filter((v) => v.city === "Austin" && v.category === "general_handyman");
  const seaAppliance = vendors.filter((v) => v.city === "Seattle" && v.category === "appliance");

  // ---- 5 repair requests in various stages ----------------------------------
  const baseContact = {
    contact_name: "Dana Demo",
    contact_email: "demo@repairquote.app",
    contact_phone: "+15125551234",
    contact_preference: "sms",
  };

  const mkRequest = async (data: Record<string, unknown>) => {
    const existing = await prisma.repairRequest.findFirst({
      where: { user_id: user.id, problem_description: data.problem_description as string },
    });
    if (existing) return existing;
    return prisma.repairRequest.create({ data: data as never });
  };

  // R1: full happy path -> quotes_ranked, replies parsed
  const r1 = await mkRequest({
    user_id: user.id,
    property_id: properties[0].id,
    repair_category: "plumbing",
    problem_description: "The kitchen sink is leaking under the cabinet. Water pools every time we run the faucet. Started three days ago.",
    urgency: "high",
    preferred_time_windows: JSON.stringify(["Friday afternoon", "Saturday morning"]),
    flexible_schedule: false,
    budget_min: 100, budget_max: 400,
    ...baseContact,
    status: "quotes_ranked",
    ai_issue_summary: "Plumbing issue: kitchen sink leaking under the cabinet, water pooling when the faucet runs, started three days ago.",
    ai_suggested_vendor_type: "Licensed plumber",
    ai_search_terms_json: JSON.stringify(["plumber", "leak repair", "plumber Austin TX"]),
    ai_missing_details_json: JSON.stringify(["Photos of the P-trap area would help vendors estimate."]),
    ai_risk_flags_json: JSON.stringify(["Active water leak may cause cabinet damage. Consider shutting off the supply valve under the sink."]),
  });

  // R2: outreach drafted (electrical)
  const r2 = await mkRequest({
    user_id: user.id,
    property_id: properties[0].id,
    repair_category: "electrical",
    problem_description: "Two outlets in the living room stopped working after a storm. Breaker looks fine but nothing resets.",
    urgency: "medium",
    preferred_time_windows: JSON.stringify(["Weekday evenings"]),
    flexible_schedule: true,
    budget_min: null, budget_max: null,
    ...baseContact,
    status: "outreach_drafted",
    ai_issue_summary: "Electrical issue: two living-room outlets dead after a storm; breaker appears normal.",
    ai_suggested_vendor_type: "Licensed electrician",
    ai_search_terms_json: JSON.stringify(["electrician", "outlet repair", "electrician Austin TX"]),
    ai_missing_details_json: JSON.stringify(["Did any GFCI outlet trip elsewhere in the house?"]),
    ai_risk_flags_json: JSON.stringify(["Electrical hazard signals detected. Avoid using the affected outlets until inspected."]),
  });

  // R3: structured (appliance, Seattle)
  const r3 = await mkRequest({
    user_id: user.id,
    property_id: properties[2].id,
    repair_category: "appliance",
    problem_description: "Whirlpool dishwasher won't drain. Standing water at the bottom after every cycle.",
    urgency: "medium",
    preferred_time_windows: JSON.stringify(["Saturday morning"]),
    flexible_schedule: false,
    budget_min: 80, budget_max: 250,
    ...baseContact,
    status: "structured",
    ai_issue_summary: "Appliance issue: Whirlpool dishwasher not draining, standing water after cycles.",
    ai_suggested_vendor_type: "Appliance repair technician",
    ai_search_terms_json: JSON.stringify(["appliance repair", "dishwasher repair", "appliance repair Seattle WA"]),
    ai_missing_details_json: JSON.stringify(["Model number from the door sticker, if available."]),
    ai_risk_flags_json: JSON.stringify([]),
  });

  // R4: vendor_selected -> handyman
  const r4 = await mkRequest({
    user_id: user.id,
    property_id: properties[1].id,
    repair_category: "general_handyman",
    problem_description: "Need drywall patch and paint touch-up where a TV mount was removed, roughly 4 holes.",
    urgency: "low",
    preferred_time_windows: JSON.stringify(["Flexible"]),
    flexible_schedule: true,
    budget_min: 100, budget_max: 300,
    ...baseContact,
    status: "vendor_selected",
    ai_issue_summary: "Handyman job: patch 4 drywall holes from a removed TV mount and touch up paint.",
    ai_suggested_vendor_type: "General handyman",
    ai_search_terms_json: JSON.stringify(["handyman", "drywall repair", "handyman Austin TX"]),
    ai_missing_details_json: JSON.stringify([]),
    ai_risk_flags_json: JSON.stringify([]),
  });

  // R5: closed
  const r5 = await mkRequest({
    user_id: user.id,
    property_id: properties[0].id,
    repair_category: "locksmith",
    problem_description: "Front door deadbolt sticks; tenant struggles to lock it at night. Needs adjustment or replacement.",
    urgency: "high",
    preferred_time_windows: JSON.stringify(["Any weekday"]),
    flexible_schedule: true,
    budget_min: null, budget_max: null,
    ...baseContact,
    status: "closed",
    ai_issue_summary: "Locksmith job: sticking front-door deadbolt needs adjustment or replacement.",
    ai_suggested_vendor_type: "Locksmith",
    ai_search_terms_json: JSON.stringify(["locksmith", "deadbolt repair"]),
    ai_missing_details_json: JSON.stringify([]),
    ai_risk_flags_json: JSON.stringify(["Tenant security issue — prioritize scheduling."]),
  });

  // ---- vendor links ----------------------------------------------------------
  const linkVendors = async (requestId: string, vs: typeof vendors, selected: boolean) => {
    for (let i = 0; i < vs.length; i++) {
      await prisma.repairRequestVendor.upsert({
        where: { repair_request_id_vendor_id: { repair_request_id: requestId, vendor_id: vs[i].id } },
        update: { selected_for_outreach: selected },
        create: { repair_request_id: requestId, vendor_id: vs[i].id, search_rank: i + 1, selected_for_outreach: selected },
      });
    }
  };
  await linkVendors(r1.id, [...atxPlumbers, ...atxHandy].slice(0, 4), true);
  await linkVendors(r2.id, atxElectricians, true);
  await linkVendors(r3.id, seaAppliance, false);
  await linkVendors(r4.id, atxHandy, true);

  // ---- 8 outreach messages, 5 with parsed replies ----------------------------
  const replies: Array<{ vendor: (typeof vendors)[number]; request: typeof r1; reply: string | null; hoursToReply?: number }> = [
    { vendor: atxPlumbers[0], request: r1, reply: "Hi! Sounds like a P-trap or supply line leak. Usually runs $150-$250 depending on parts. I could come Friday afternoon around 3pm. - Mike", hoursToReply: 2 },
    { vendor: atxPlumbers[1], request: r1, reply: "We can take a look. Service call is $89 which goes toward the repair, most sink leaks land around $200. Earliest is Saturday morning 9am.", hoursToReply: 5 },
    { vendor: atxHandy[0], request: r1, reply: "I'd want to see a photo of the leak first. If it's just the drain assembly I charge $120 flat. Could swing by tomorrow evening.", hoursToReply: 12 },
    { vendor: atxElectricians[0], request: r2, reply: "Could be a tripped GFCI feeding those outlets or storm damage. Diagnostic visit is $110, repairs typically $150-$350. Available next Tuesday.", hoursToReply: 8 },
    { vendor: atxHandy[0], request: r4, reply: "4 holes patch + paint is a half-day job, $180 if you have the matching paint, $260 if I supply it. Free this Thursday.", hoursToReply: 3 },
    { vendor: atxPlumbers.length > 2 ? atxPlumbers[2] : atxHandy[0], request: r1, reply: null },
    { vendor: atxElectricians.length > 1 ? atxElectricians[1] : atxElectricians[0], request: r2, reply: null },
    { vendor: atxHandy.length > 1 ? atxHandy[1] : atxHandy[0], request: r4, reply: null },
  ];

  const outreachRows = [];
  for (const item of replies) {
    if (!item.vendor) continue;
    const existing = await prisma.outreachMessage.findFirst({
      where: { repair_request_id: item.request.id, vendor_id: item.vendor.id },
    });
    if (existing) { outreachRows.push(existing); continue; }

    const sentAt = new Date(Date.now() - 24 * 3600_000);
    const body = `Hi ${item.vendor.name}, I have a small repair job near Austin, TX. ${item.request.ai_issue_summary} The owner is available Friday afternoon or Saturday morning. Are you available, and can you share an estimated quote? Please reply with a price range and earliest available time. Thanks, Dana.`;

    let data: Record<string, unknown> = {
      repair_request_id: item.request.id,
      vendor_id: item.vendor.id,
      channel: "sms_draft",
      message_body: body,
      status: item.reply ? "replied" : "manually_sent",
      sent_at: sentAt,
    };
    if (item.reply) {
      const parsed = parseVendorReply(item.reply);
      data = {
        ...data,
        raw_reply: item.reply,
        replied_at: new Date(sentAt.getTime() + (item.hoursToReply ?? 6) * 3600_000),
        parsed_quote_min: parsed.quote_min,
        parsed_quote_max: parsed.quote_max,
        parsed_quote_amount: parsed.quote_amount,
        parsed_availability: parsed.availability,
        parsed_conditions: parsed.conditions,
        parsed_needs_more_info: parsed.needs_more_info,
        parsed_declined: parsed.declined,
        confidence_score: parsed.confidence_score,
      };
    }
    outreachRows.push(await prisma.outreachMessage.create({ data: data as never }));
  }

  // ---- quote options for R1 (ranked) and R4 (selected) ----------------------
  const buildQuotes = async (requestId: string, selectVendorId?: string) => {
    const msgs = await prisma.outreachMessage.findMany({
      where: { repair_request_id: requestId, status: "replied" },
      include: { vendor: true },
    });
    if (msgs.length === 0) return;
    const candidates: RankCandidate[] = msgs.map((m) => ({
      vendor_id: m.vendor_id,
      vendor_name: m.vendor.name,
      outreach_message_id: m.id,
      quote_min: m.parsed_quote_min, quote_max: m.parsed_quote_max, quote_amount: m.parsed_quote_amount,
      availability: m.parsed_availability, conditions: m.parsed_conditions,
      rating: m.vendor.rating, distance_miles: m.vendor.distance_miles,
      response_hours: m.sent_at && m.replied_at ? (m.replied_at.getTime() - m.sent_at.getTime()) / 3600_000 : null,
      declined: m.parsed_declined, confidence_score: m.confidence_score,
    }));
    const ranking = rankQuotes(candidates);
    for (const opt of ranking.ranked_options) {
      const exists = await prisma.quoteOption.findFirst({
        where: { repair_request_id: requestId, vendor_id: opt.vendor_id },
      });
      if (exists) continue;
      await prisma.quoteOption.create({
        data: {
          repair_request_id: requestId,
          vendor_id: opt.vendor_id,
          outreach_message_id: opt.outreach_message_id,
          quote_min: opt.quote_min, quote_max: opt.quote_max, quote_amount: opt.quote_amount,
          availability: opt.availability, conditions: opt.conditions,
          score: opt.score, recommendation_reason: opt.recommendation_reason,
          risk_note: opt.risk_note,
          status: opt.vendor_id === selectVendorId ? "selected" : "candidate",
        },
      });
    }
  };
  await buildQuotes(r1.id);
  await buildQuotes(r4.id, atxHandy[0]?.id);

  // ---- audit trail seed ------------------------------------------------------
  await prisma.auditLog.create({
    data: {
      user_id: user.id, repair_request_id: r1.id, actor: "system",
      action: "seed", entity_type: "repair_request", entity_id: r1.id,
      after_json: JSON.stringify({ note: "Seeded demo data" }),
    },
  });

  console.log("Seed complete.");
  console.log("  Demo login: demo@repairquote.app / Demo1234!");
  console.log(`  Users: 1 | Properties: ${properties.length} | Requests: 5 | Vendors: ${vendors.length} | Outreach: ${outreachRows.length}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());

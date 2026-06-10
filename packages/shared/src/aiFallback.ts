/**
 * Deterministic AI fallback engine.
 *
 * Used by:
 *  - apps/api MockLLMProvider (when OPENAI_API_KEY is missing)
 *  - apps/api as a safety net when real LLM output fails Zod validation
 *  - apps/mobile mock mode (EXPO_PUBLIC_API_MODE=mock) so the app runs
 *    fully offline with believable results
 *
 * Everything here is rule-based: no network, no secrets, no hallucination.
 */
import {
  CATEGORY_TO_VENDOR_TYPE,
  REPAIR_CATEGORY_LABELS,
  SCORE_WEIGHTS,
  type OutreachChannel,
  type RepairCategory,
  type UrgencyLevel,
} from "./constants";
import type {
  OutreachDraftOutput,
  ParsedReply,
  RankOutput,
  RankedOption,
  StructureOutput,
} from "./schemas";

// ---------------------------------------------------------------------------
// 1. Structure repair request
// ---------------------------------------------------------------------------
export interface StructureInput {
  repair_category: RepairCategory;
  problem_description: string;
  urgency: UrgencyLevel;
  photo_count: number;
  city: string;
  state: string;
  zip?: string | null;
}

const RISK_KEYWORDS: Array<{ pattern: RegExp; flag: string }> = [
  { pattern: /gas|carbon monoxide|smell of gas/i, flag: "Possible gas hazard. If you smell gas, leave the property and call your gas utility or 911 before scheduling repairs." },
  { pattern: /spark|breaker|panel|exposed wir|shock/i, flag: "Electrical hazard signals detected. Avoid touching affected wiring; a licensed electrician is recommended." },
  { pattern: /flood|standing water|burst|gushing|water everywhere|leak(?:ing|s)?\b.*\bwater|water\b.*\bleak(?:ing|s)?|sink.*leak|leak.*sink|pipe.*leak|leak(?:ing)? under/i, flag: "Active water leak may cause property damage. Consider shutting off the water supply to the affected fixture." },
  { pattern: /mold|mildew/i, flag: "Possible mold. Remediation may require a specialist and could affect quote accuracy." },
  { pattern: /no heat|no a\/?c|no air/i, flag: "Loss of heating/cooling. In extreme weather this may be urgent for tenant habitability." },
  { pattern: /roof|ceiling leak|ceiling stain/i, flag: "Possible roof or ceiling leak. Source may not be visible without inspection." },
];

const SEARCH_TERM_BASE: Record<RepairCategory, string[]> = {
  plumbing: ["plumber", "plumbing repair", "leak repair"],
  electrical: ["electrician", "electrical repair"],
  appliance: ["appliance repair", "appliance technician"],
  hvac: ["hvac repair", "ac repair", "furnace repair"],
  locksmith: ["locksmith", "lock repair"],
  drywall_paint: ["drywall repair", "painter", "patch and paint"],
  cleaning_turnover: ["cleaning service", "move out cleaning", "turnover cleaning"],
  general_handyman: ["handyman", "home repair service"],
  other: ["handyman", "home repair service"],
};

function sentenceCase(s: string): string {
  const t = s.trim().replace(/\s+/g, " ");
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function structureRepairRequest(input: StructureInput): StructureOutput {
  const desc = input.problem_description.trim();
  const firstSentence = desc.split(/(?<=[.!?])\s+/)[0]?.slice(0, 220) ?? desc.slice(0, 220);
  const categoryLabel = REPAIR_CATEGORY_LABELS[input.repair_category];

  const missing: string[] = [];
  if (input.photo_count === 0) missing.push("Photos of the issue would help vendors estimate more accurately.");
  if (desc.length < 60) missing.push("A more detailed description (what, where, since when) will improve quotes.");
  if (!/\b(since|started|yesterday|last week|days?|weeks?|months?)\b/i.test(desc)) {
    missing.push("How long has this issue been happening?");
  }
  if (input.repair_category === "appliance" && !/\b(brand|model|samsung|lg|whirlpool|ge|bosch|maytag|frigidaire)\b/i.test(desc)) {
    missing.push("Appliance brand and model number, if available.");
  }

  const risks: string[] = [];
  for (const { pattern, flag } of RISK_KEYWORDS) {
    if (pattern.test(desc)) risks.push(flag);
  }
  if (input.urgency === "emergency") {
    risks.push(
      "Marked as emergency. For active safety hazards (gas leak, fire risk, major flooding) contact emergency services or your utility provider first — do not rely only on this app."
    );
  }

  const urgencyReasonMap: Record<UrgencyLevel, string> = {
    low: "Issue appears cosmetic or non-blocking; scheduling can be flexible.",
    medium: "Issue affects daily use but is not an immediate hazard.",
    high: "Issue significantly impacts the home and should be addressed within days.",
    emergency: "User flagged this as an emergency requiring immediate attention.",
  };

  const terms = [
    ...SEARCH_TERM_BASE[input.repair_category],
    `${SEARCH_TERM_BASE[input.repair_category][0]} ${input.city} ${input.state}`,
  ].slice(0, 6);

  return {
    issue_summary: sentenceCase(`${categoryLabel} issue: ${firstSentence}`),
    normalized_category: input.repair_category,
    suggested_vendor_type: CATEGORY_TO_VENDOR_TYPE[input.repair_category],
    search_terms: terms,
    missing_details: missing,
    risk_flags: risks,
    urgency_reason: urgencyReasonMap[input.urgency],
    customer_safe_summary: sentenceCase(
      `Small ${categoryLabel.toLowerCase()} repair near ${input.city}, ${input.state}: ${firstSentence}`
    ),
  };
}

// ---------------------------------------------------------------------------
// 2. Generate outreach message (privacy-aware: city/state only, no full address)
// ---------------------------------------------------------------------------
export interface OutreachInput {
  issue_summary: string;
  city: string;
  state: string;
  preferred_time_windows: string[];
  budget_min?: number | null;
  budget_max?: number | null;
  vendor_name?: string | null;
  channel: OutreachChannel;
  contact_name?: string | null;
}

export function generateOutreachDraft(input: OutreachInput): OutreachDraftOutput {
  const greeting = input.vendor_name ? `Hi ${input.vendor_name},` : "Hi,";
  const where = `near ${input.city}, ${input.state}`;
  const availability =
    input.preferred_time_windows.length > 0
      ? `The owner is available ${input.preferred_time_windows.slice(0, 2).join(" or ")}.`
      : "Scheduling is flexible this week.";
  const budget =
    input.budget_min != null && input.budget_max != null
      ? ` Budget range is roughly $${input.budget_min}-$${input.budget_max}, open to your estimate.`
      : "";
  const issue = input.issue_summary.replace(/\.+$/, "");

  const core = `${greeting} I have a small repair job ${where}. ${issue}. ${availability}${budget} Are you available, and can you share an estimated quote? Please reply with a price range and your earliest available time. Thanks${input.contact_name ? `, ${input.contact_name}` : ""}.`;

  const safety = [
    "Full address is not shared until you choose this vendor.",
    "This is a repair inquiry, not a commitment to hire.",
  ];

  if (input.channel === "email_draft") {
    return {
      channel: "email_draft",
      subject: `Repair quote request — ${input.city}, ${input.state}`,
      body: core,
      safety_notes: safety,
    };
  }
  if (input.channel === "phone_script") {
    return {
      channel: "phone_script",
      subject: null,
      body: `${greeting} I'm calling about a small repair job ${where}. ${issue}. ${availability} Could you give me a rough price range over the phone, and your earliest available time? Thanks.`,
      safety_notes: safety,
    };
  }
  return { channel: "sms_draft", subject: null, body: core, safety_notes: safety };
}

// ---------------------------------------------------------------------------
// 3. Parse vendor reply (regex-based deterministic parser)
// ---------------------------------------------------------------------------
const DECLINE_PATTERNS =
  /\b(not available|can'?t (?:take|do|make)|unable to|fully booked|don'?t service|do not service|outside (?:our|my) (?:service )?area|too busy|pass on this|not interested)\b/i;
const NEEDS_INFO_PATTERNS =
  /\b(send (?:me )?(?:a )?(?:photo|pic|picture|video)s?|more (?:photos|details|info|information)|need to see|come (?:out|by) (?:and|to) (?:look|see|inspect)|on-?site (?:visit|estimate|inspection)|what (?:brand|model))\b/i;
const AVAILABILITY_PATTERNS =
  /\b(today|tomorrow|tonight|this (?:week|weekend|afternoon|morning|evening)|next (?:week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening|weekend|am|pm|\d{1,2}(?::\d{2})?\s?(?:am|pm))\b/gi;

function extractDollarAmounts(text: string): number[] {
  const amounts: number[] = [];
  const re = /\$\s?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)|(\d{2,5})\s?(?:dollars|bucks|usd)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = (m[1] ?? m[2] ?? "").replace(/,/g, "");
    const n = Number.parseFloat(raw);
    if (Number.isFinite(n) && n > 0 && n < 1_000_000) amounts.push(n);
  }
  return amounts;
}

export function parseVendorReply(rawReply: string): ParsedReply {
  const text = rawReply.trim();
  const declined = DECLINE_PATTERNS.test(text);
  const needsMoreInfo = NEEDS_INFO_PATTERNS.test(text);
  const amounts = extractDollarAmounts(text);

  let quoteMin: number | null = null;
  let quoteMax: number | null = null;
  let quoteAmount: number | null = null;
  if (amounts.length === 1) {
    quoteAmount = amounts[0];
  } else if (amounts.length >= 2) {
    quoteMin = Math.min(...amounts);
    quoteMax = Math.max(...amounts);
    quoteAmount = Math.round((quoteMin + quoteMax) / 2);
  }

  const availMatches = text.match(AVAILABILITY_PATTERNS);
  const availability =
    availMatches && availMatches.length > 0
      ? // Use the sentence containing the first availability keyword for context
        (text
          .split(/(?<=[.!?])\s+/)
          .find((s) => AVAILABILITY_PATTERNS.test(s)) ?? availMatches.slice(0, 4).join(", "))
          .slice(0, 300)
      : null;

  const conditionMatch = text.match(
    /\b(?:depends on|depending on|if .{3,80}|plus (?:parts|materials)|not including .{3,60}|after (?:inspection|seeing it)|could be more)\b[^.!?]*/i
  );
  const conditions = conditionMatch ? conditionMatch[0].slice(0, 300) : null;

  let confidence = 0.2;
  if (amounts.length > 0) confidence += 0.4;
  if (availability) confidence += 0.2;
  if (declined) confidence = Math.max(confidence, 0.7);
  if (amounts.length === 0 && !declined && !needsMoreInfo) confidence = 0.2;
  confidence = Math.min(confidence, 0.95);

  const parts: string[] = [];
  if (declined) parts.push("Vendor appears to have declined.");
  if (quoteAmount != null) parts.push(`Found quote signal around $${quoteAmount}.`);
  if (quoteMin != null && quoteMax != null) parts.push(`Detected a range $${quoteMin}-$${quoteMax}.`);
  if (availability) parts.push("Detected availability information.");
  if (needsMoreInfo) parts.push("Vendor requested more details before quoting.");
  if (parts.length === 0) parts.push("Could not confidently extract quote details. Needs review.");

  return {
    quote_min: quoteMin,
    quote_max: quoteMax,
    quote_amount: quoteAmount,
    availability,
    conditions,
    needs_more_info: needsMoreInfo,
    declined,
    confidence_score: Math.round(confidence * 100) / 100,
    explanation: parts.join(" "),
  };
}

// ---------------------------------------------------------------------------
// 4. Rank quotes -> Top 3
// ---------------------------------------------------------------------------
export interface RankCandidate {
  vendor_id: string;
  vendor_name: string;
  outreach_message_id: string | null;
  quote_min: number | null;
  quote_max: number | null;
  quote_amount: number | null;
  availability: string | null;
  conditions: string | null;
  rating: number | null;
  distance_miles: number | null;
  /** hours between sent_at and replied_at; null = unknown */
  response_hours: number | null;
  declined: boolean;
  confidence_score: number | null;
}

function norm(value: number, min: number, max: number): number {
  if (max <= min) return 0.5;
  return (value - min) / (max - min);
}

/** A usable price even when the parser only extracted a min/max range. */
function effectivePrice(c: RankCandidate): number | null {
  if (c.quote_amount != null) return c.quote_amount;
  if (c.quote_min != null && c.quote_max != null) return Math.round((c.quote_min + c.quote_max) / 2);
  return c.quote_min ?? c.quote_max ?? null;
}

export function rankQuotes(candidates: RankCandidate[]): RankOutput {
  const usable = candidates.filter((c) => !c.declined && effectivePrice(c) != null);
  if (usable.length === 0) return { ranked_options: [], top3: [] };

  const prices = usable.map((c) => effectivePrice(c) as number);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  const ranked: RankedOption[] = usable.map((c) => {
    const price = effectivePrice(c) as number;
    const priceScore = 1 - norm(price, minPrice, maxPrice); // cheaper = better

    let availabilityScore = 0.3;
    if (c.availability) {
      availabilityScore = /today|tomorrow|tonight/i.test(c.availability)
        ? 1
        : /this week|this weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday/i.test(c.availability)
          ? 0.75
          : 0.5;
    }

    const ratingScore = c.rating != null ? Math.min(c.rating / 5, 1) : 0.5;
    const distanceScore =
      c.distance_miles != null ? Math.max(0, 1 - Math.min(c.distance_miles, 50) / 50) : 0.5;
    const responseScore =
      c.response_hours != null ? Math.max(0, 1 - Math.min(c.response_hours, 48) / 48) : 0.5;

    const score =
      priceScore * SCORE_WEIGHTS.price +
      availabilityScore * SCORE_WEIGHTS.availability +
      ratingScore * SCORE_WEIGHTS.rating +
      distanceScore * SCORE_WEIGHTS.distance +
      responseScore * SCORE_WEIGHTS.responseSpeed;

    const reasons: string[] = [];
    if (priceScore >= 0.66) reasons.push("competitive price");
    if (availabilityScore >= 0.75) reasons.push("fast availability");
    if (ratingScore >= 0.84) reasons.push("strong rating");
    if (distanceScore >= 0.7) reasons.push("close to the property");
    if (responseScore >= 0.7) reasons.push("quick to respond");
    if (reasons.length === 0) reasons.push("balanced option across price, availability and rating");

    const risks: string[] = [];
    if (c.confidence_score != null && c.confidence_score < 0.5)
      risks.push("Parsed quote has low confidence — verify with the vendor.");
    if (c.conditions) risks.push(`Conditional quote: ${c.conditions}`);
    if (c.quote_min != null && c.quote_max != null && c.quote_max > c.quote_min * 1.8)
      risks.push("Wide price range — final price may vary significantly.");
    if (c.rating != null && c.rating < 4) risks.push("Rating below 4.0 — check recent reviews.");

    return {
      vendor_id: c.vendor_id,
      outreach_message_id: c.outreach_message_id,
      quote_min: c.quote_min,
      quote_max: c.quote_max,
      quote_amount: c.quote_amount,
      availability: c.availability,
      conditions: c.conditions,
      score: Math.round(score * 1000) / 1000,
      recommendation_reason: `${c.vendor_name}: ${reasons.join(", ")}.`,
      risk_note: risks.length > 0 ? risks.join(" ") : null,
    };
  });

  ranked.sort((a, b) => b.score - a.score);
  return { ranked_options: ranked, top3: ranked.slice(0, 3) };
}

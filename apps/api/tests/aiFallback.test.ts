import { describe, it, expect } from "vitest";
import {
  structureRepairRequest,
  generateOutreachDraft,
  parseVendorReply,
  rankQuotes,
  StructureOutputSchema,
  OutreachDraftOutputSchema,
  ParsedReplySchema,
} from "@repairquote/shared";

describe("deterministic structure", () => {
  it("produces schema-valid output with risk flags for emergencies", () => {
    const out = structureRepairRequest({
      repair_category: "plumbing",
      problem_description: "Pipe burst, water everywhere in the basement",
      urgency: "emergency",
      photo_count: 0,
      city: "Austin",
      state: "TX",
    });
    expect(StructureOutputSchema.safeParse(out).success).toBe(true);
    expect(out.risk_flags.join(" ")).toMatch(/emergency/i);
    expect(out.missing_details.length).toBeGreaterThan(0); // no photos
  });
});

describe("deterministic outreach", () => {
  it("never includes street addresses and always asks for a quote", () => {
    const out = generateOutreachDraft({
      issue_summary: "Kitchen sink leaking under the cabinet",
      city: "Austin",
      state: "TX",
      preferred_time_windows: ["Friday afternoon"],
      budget_min: 100,
      budget_max: 400,
      vendor_name: "Hill Country Plumbing Co.",
      channel: "sms_draft",
      contact_name: "Dana",
    });
    expect(OutreachDraftOutputSchema.safeParse(out).success).toBe(true);
    expect(out.body).toContain("Austin, TX");
    expect(out.body.toLowerCase()).toContain("estimated quote");
    expect(out.body.toLowerCase()).not.toContain("guarantee");
  });

  it("creates an email subject for email drafts", () => {
    const out = generateOutreachDraft({
      issue_summary: "Dishwasher won't drain",
      city: "Seattle", state: "WA",
      preferred_time_windows: [],
      channel: "email_draft",
    });
    expect(out.subject).toBeTruthy();
  });
});

describe("reply parsing", () => {
  it("extracts a price range and availability", () => {
    const parsed = parseVendorReply(
      "Hi! Usually runs $150-$250 depending on parts. I could come Friday afternoon around 3pm."
    );
    expect(ParsedReplySchema.safeParse(parsed).success).toBe(true);
    expect(parsed.quote_min).toBe(150);
    expect(parsed.quote_max).toBe(250);
    expect(parsed.availability).toMatch(/friday/i);
    expect(parsed.declined).toBe(false);
  });

  it("detects declines", () => {
    const parsed = parseVendorReply("Sorry, we're fully booked this month and can't take new jobs.");
    expect(parsed.declined).toBe(true);
    expect(parsed.confidence_score).toBeGreaterThanOrEqual(0.7);
  });

  it("detects needs-more-info requests", () => {
    const parsed = parseVendorReply("Can you send me a photo of the leak first? Hard to quote blind.");
    expect(parsed.needs_more_info).toBe(true);
  });

  it("reports low confidence for vague replies", () => {
    const parsed = parseVendorReply("ok");
    expect(parsed.confidence_score).toBeLessThan(0.5);
  });
});

describe("quote ranking", () => {
  const base = {
    outreach_message_id: null,
    quote_min: null,
    quote_max: null,
    availability: null,
    conditions: null,
    rating: 4.5,
    distance_miles: 5,
    response_hours: 4,
    declined: false,
    confidence_score: 0.8,
  };

  it("ranks cheaper+faster vendors higher and excludes declines", () => {
    const result = rankQuotes([
      { ...base, vendor_id: "v1", vendor_name: "Cheap & Fast", quote_amount: 150, availability: "tomorrow morning" },
      { ...base, vendor_id: "v2", vendor_name: "Pricey & Slow", quote_amount: 400, availability: "in three weeks", response_hours: 40 },
      { ...base, vendor_id: "v3", vendor_name: "Declined Co", quote_amount: 100, declined: true },
    ]);
    expect(result.ranked_options.length).toBe(2);
    expect(result.top3[0].vendor_id).toBe("v1");
    expect(result.ranked_options.find((o) => o.vendor_id === "v3")).toBeUndefined();
  });

  it("adds risk notes for wide ranges and low confidence", () => {
    const result = rankQuotes([
      {
        ...base, vendor_id: "v1", vendor_name: "Wide Range LLC",
        quote_min: 100, quote_max: 500, quote_amount: 300, confidence_score: 0.3,
      },
    ]);
    expect(result.top3[0].risk_note).toMatch(/confidence|range/i);
  });

  it("returns empty results when nothing is usable", () => {
    const result = rankQuotes([
      { ...base, vendor_id: "v1", vendor_name: "No Quote Yet", quote_amount: null },
    ]);
    expect(result.top3.length).toBe(0);
  });
});

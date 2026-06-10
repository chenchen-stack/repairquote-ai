/**
 * End-to-end mock-mode flow:
 * create request -> AI structure -> vendor search -> select -> outreach drafts
 * -> paste reply -> parse -> rank quotes -> select vendor.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { createUserAndLogin, createProperty, createRepairRequest } from "./helpers";

let app: FastifyInstance;
let auth: Record<string, string>;
let propertyId: string;
let requestId: string;
let vendorIds: string[] = [];
let outreachIds: string[] = [];

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
  ({ auth } = await createUserAndLogin(app, "flow@test.com"));
  propertyId = (await createProperty(app, auth)).id;
  requestId = (await createRepairRequest(app, auth, propertyId)).id;
});
afterAll(async () => {
  await app.close();
});

describe("repair request lifecycle", () => {
  it("creates with status=submitted", async () => {
    const res = await app.inject({ method: "GET", url: `/repair-requests/${requestId}`, headers: auth });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe("submitted");
  });

  it("AI structures the request (mock provider)", async () => {
    const res = await app.inject({
      method: "POST", url: `/repair-requests/${requestId}/ai/structure`, headers: auth,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ai_output.issue_summary.toLowerCase()).toContain("plumbing");
    expect(body.ai_output.search_terms.length).toBeGreaterThan(0);
    // Risk flag for active water leak should be detected from the description.
    expect(body.ai_output.risk_flags.join(" ").toLowerCase()).toContain("leak");

    const after = await app.inject({ method: "GET", url: `/repair-requests/${requestId}`, headers: auth });
    expect(after.json().status).toBe("structured");
  });

  it("searches mock vendors and links them to the request", async () => {
    const res = await app.inject({
      method: "POST", url: "/vendors/search", headers: auth,
      payload: {
        repair_request_id: requestId,
        category: "plumbing",
        search_terms: ["plumber"],
        city: "Austin",
        state: "TX",
        radius_miles: 25,
      },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.provider).toBe("mock");
    expect(body.vendors.length).toBeGreaterThanOrEqual(2);
    expect(body.disclaimer).toBeTruthy();
    vendorIds = body.vendors.slice(0, 2).map((v: { id: string }) => v.id);

    const after = await app.inject({ method: "GET", url: `/repair-requests/${requestId}`, headers: auth });
    expect(after.json().status).toBe("vendors_found");
  });

  it("generates outreach drafts that respect privacy rules", async () => {
    const res = await app.inject({
      method: "POST", url: `/repair-requests/${requestId}/ai/generate-outreach`, headers: auth,
      payload: { vendor_ids: vendorIds, channel: "sms_draft" },
    });
    expect(res.statusCode).toBe(200);
    const { drafts } = res.json();
    expect(drafts.length).toBe(2);
    outreachIds = drafts.map((d: { id: string }) => d.id);
    for (const d of drafts) {
      expect(d.status).toBe("draft");
      expect(d.message_body).toContain("Austin, TX");
      // Never leak the full street address in drafts.
      expect(d.message_body).not.toContain("100 Main St");
      expect(d.message_body.toLowerCase()).toContain("quote");
    }

    const after = await app.inject({ method: "GET", url: `/repair-requests/${requestId}`, headers: auth });
    expect(after.json().status).toBe("outreach_drafted");
  });

  it("blocks live sending in draft mode and audit-logs the attempt", async () => {
    const res = await app.inject({
      method: "POST", url: `/outreach/${outreachIds[0]}/send-live`, headers: auth,
    });
    expect(res.statusCode).toBe(403);

    const logs = await app.inject({ method: "GET", url: `/repair-requests/${requestId}/audit`, headers: auth });
    const actions = logs.json().map((l: { action: string }) => l.action);
    expect(actions).toContain("live_send_blocked");
  });

  it("marks a draft as manually sent", async () => {
    const res = await app.inject({
      method: "POST", url: `/outreach/${outreachIds[0]}/mark-sent`, headers: auth,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe("manually_sent");
  });

  it("pastes a vendor reply and parses a quote from it", async () => {
    const paste = await app.inject({
      method: "POST", url: `/outreach/${outreachIds[0]}/paste-reply`, headers: auth,
      payload: { raw_reply: "Hey! That's usually $150-$250 depending on parts. I'm free Friday afternoon. - Mike" },
    });
    expect(paste.statusCode).toBe(200);

    const parse = await app.inject({
      method: "POST", url: `/outreach/${outreachIds[0]}/ai/parse-reply`, headers: auth,
    });
    expect(parse.statusCode).toBe(200);
    const { parsed } = parse.json();
    expect(parsed.quote_min).toBe(150);
    expect(parsed.quote_max).toBe(250);
    expect(parsed.declined).toBe(false);
    expect(parsed.availability?.toLowerCase()).toContain("friday");
    expect(parsed.confidence_score).toBeGreaterThan(0.5);
  });

  it("parses a second reply, ranks quotes and produces top3", async () => {
    await app.inject({
      method: "POST", url: `/outreach/${outreachIds[1]}/mark-sent`, headers: auth,
    });
    await app.inject({
      method: "POST", url: `/outreach/${outreachIds[1]}/paste-reply`, headers: auth,
      payload: { raw_reply: "Service call is $89, total around $300 for that kind of leak. Earliest Saturday 9am." },
    });
    await app.inject({
      method: "POST", url: `/outreach/${outreachIds[1]}/ai/parse-reply`, headers: auth,
    });

    const rank = await app.inject({
      method: "POST", url: `/repair-requests/${requestId}/ai/rank-quotes`, headers: auth,
    });
    expect(rank.statusCode).toBe(200);
    const { quotes, top3 } = rank.json();
    expect(quotes.length).toBe(2);
    expect(top3.length).toBe(2);
    expect(top3[0].score).toBeGreaterThanOrEqual(top3[1].score);
    expect(top3[0].recommendation_reason).toBeTruthy();

    const after = await app.inject({ method: "GET", url: `/repair-requests/${requestId}`, headers: auth });
    expect(after.json().status).toBe("quotes_ranked");
  });

  it("selects a vendor and transitions to vendor_selected", async () => {
    const quotes = await app.inject({ method: "GET", url: `/repair-requests/${requestId}/quotes`, headers: auth });
    const quoteId = quotes.json()[0].id;

    const select = await app.inject({ method: "POST", url: `/quotes/${quoteId}/select`, headers: auth });
    expect(select.statusCode).toBe(200);
    expect(select.json().status).toBe("selected");

    const after = await app.inject({ method: "GET", url: `/repair-requests/${requestId}`, headers: auth });
    expect(after.json().status).toBe("vendor_selected");
  });

  it("rejects illegal status transitions", async () => {
    const res = await app.inject({
      method: "PATCH", url: `/repair-requests/${requestId}`, headers: auth,
      payload: { status: "submitted" },
    });
    expect(res.statusCode).toBe(400);
  });
});

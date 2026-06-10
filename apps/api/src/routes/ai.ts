import type { FastifyInstance } from "fastify";
import {
  rankQuotes,
  type RankCandidate,
  type OutreachChannel,
  type RepairCategory,
  type UrgencyLevel,
} from "@repairquote/shared";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { toJson, parseJsonArray } from "../lib/json";
import { serializeRepairRequest, serializeOutreach, serializeQuote } from "../lib/serializers";
import { notFound, badRequest } from "../lib/errors";
import { getLLMProvider } from "../services/llm";
import { transitionRequest } from "../services/stateMachine";

async function ownedRequest(id: string, userId: string) {
  const row = await prisma.repairRequest.findFirst({
    where: { id, user_id: userId },
    include: { property: true, photos: true },
  });
  if (!row) throw notFound("Repair request not found");
  return row;
}

export async function aiRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  /** Prompt 1: structure the repair request. */
  app.post<{ Params: { id: string } }>("/repair-requests/:id/ai/structure", async (request) => {
    const row = await ownedRequest(request.params.id, request.userId);
    const llm = getLLMProvider();

    const output = await llm.structureRequest({
      repair_category: row.repair_category as RepairCategory,
      problem_description: row.problem_description,
      urgency: row.urgency as UrgencyLevel,
      photo_count: row.photos.length,
      city: row.property.city,
      state: row.property.state,
      zip: row.property.zip,
    });

    const updated = await prisma.repairRequest.update({
      where: { id: row.id },
      data: {
        ai_issue_summary: output.issue_summary,
        ai_suggested_vendor_type: output.suggested_vendor_type,
        ai_search_terms_json: toJson(output.search_terms),
        ai_missing_details_json: toJson(output.missing_details),
        ai_risk_flags_json: toJson(output.risk_flags),
        repair_category: output.normalized_category,
      },
      include: { property: true, photos: true },
    });
    if (row.status === "submitted") {
      await transitionRequest(row.id, request.userId, "structured", "ai");
    }
    await audit({
      user_id: request.userId, repair_request_id: row.id, actor: "ai",
      action: "ai_structure", entity_type: "repair_request", entity_id: row.id,
      after: { provider: llm.name, ...output },
    });
    return { ...serializeRepairRequest({ ...updated, status: row.status === "submitted" ? "structured" : updated.status }), ai_output: output };
  });

  /** Prompt 2: generate outreach drafts for selected vendors. */
  app.post<{ Params: { id: string }; Body: { vendor_ids?: string[]; channel?: OutreachChannel } }>(
    "/repair-requests/:id/ai/generate-outreach",
    async (request) => {
      const row = await ownedRequest(request.params.id, request.userId);
      const vendorIds: string[] = request.body?.vendor_ids ?? [];
      const channel: OutreachChannel = request.body?.channel ?? "sms_draft";
      if (vendorIds.length === 0) throw badRequest("vendor_ids is required");

      const links = await prisma.repairRequestVendor.findMany({
        where: { repair_request_id: row.id, vendor_id: { in: vendorIds } },
        include: { vendor: true },
      });
      if (links.length === 0) throw badRequest("Selected vendors are not linked to this request. Run vendor search first.");

      const llm = getLLMProvider();
      const drafts = [];
      for (const link of links) {
        const draft = await llm.generateOutreach({
          issue_summary: row.ai_issue_summary ?? row.problem_description.slice(0, 200),
          city: row.property.city,
          state: row.property.state,
          preferred_time_windows: parseJsonArray(row.preferred_time_windows),
          budget_min: row.budget_min,
          budget_max: row.budget_max,
          vendor_name: link.vendor.name,
          channel,
          contact_name: row.contact_name.split(" ")[0] ?? null,
        });
        const message = await prisma.outreachMessage.upsert({
          where: {
            // emulate uniqueness per (request, vendor): find then create/update
            id: (
              await prisma.outreachMessage.findFirst({
                where: { repair_request_id: row.id, vendor_id: link.vendor_id },
                select: { id: true },
              })
            )?.id ?? "___none___",
          },
          update: { channel: draft.channel, subject: draft.subject ?? null, message_body: draft.body },
          create: {
            repair_request_id: row.id,
            vendor_id: link.vendor_id,
            channel: draft.channel,
            subject: draft.subject ?? null,
            message_body: draft.body,
            status: "draft",
          },
          include: { vendor: true },
        });
        await prisma.repairRequestVendor.update({
          where: { id: link.id },
          data: { selected_for_outreach: true },
        });
        drafts.push(serializeOutreach(message));
      }

      if (["vendors_found", "structured"].includes(row.status)) {
        if (row.status === "structured") await transitionRequest(row.id, request.userId, "vendors_found", "system");
        await transitionRequest(row.id, request.userId, "outreach_drafted", "ai");
      }
      await audit({
        user_id: request.userId, repair_request_id: row.id, actor: "ai",
        action: "ai_generate_outreach", entity_type: "outreach_message",
        after: { count: drafts.length, channel },
      });
      return { drafts };
    }
  );

  /** Prompt 3: parse a pasted vendor reply. */
  app.post<{ Params: { id: string } }>("/outreach/:id/ai/parse-reply", async (request) => {
    const message = await prisma.outreachMessage.findFirst({
      where: { id: request.params.id, repair_request: { user_id: request.userId } },
      include: { repair_request: true, vendor: true },
    });
    if (!message) throw notFound("Outreach message not found");
    if (!message.raw_reply) throw badRequest("No reply pasted yet. Use POST /outreach/:id/paste-reply first.");

    const llm = getLLMProvider();
    const parsed = await llm.parseReply(message.raw_reply);

    const updated = await prisma.outreachMessage.update({
      where: { id: message.id },
      data: {
        parsed_quote_min: parsed.quote_min,
        parsed_quote_max: parsed.quote_max,
        parsed_quote_amount: parsed.quote_amount,
        parsed_availability: parsed.availability,
        parsed_conditions: parsed.conditions,
        parsed_needs_more_info: parsed.needs_more_info,
        parsed_declined: parsed.declined,
        confidence_score: parsed.confidence_score,
        status: "replied",
      },
      include: { vendor: true },
    });

    const req = message.repair_request;
    if (["outreach_drafted", "outreach_in_progress"].includes(req.status)) {
      await transitionRequest(req.id, request.userId, "replies_received", "ai");
    }
    await audit({
      user_id: request.userId, repair_request_id: req.id, actor: "ai",
      action: "ai_parse_reply", entity_type: "outreach_message", entity_id: message.id,
      after: { provider: llm.name, ...parsed },
    });
    return { outreach: serializeOutreach(updated), parsed };
  });

  /** Prompt 4: rank all parsed quotes and produce Top 3. */
  app.post<{ Params: { id: string } }>("/repair-requests/:id/ai/rank-quotes", async (request) => {
    const row = await ownedRequest(request.params.id, request.userId);
    const messages = await prisma.outreachMessage.findMany({
      where: { repair_request_id: row.id, status: "replied" },
      include: { vendor: true },
    });
    if (messages.length === 0) throw badRequest("No parsed replies yet. Paste and parse vendor replies first.");

    const candidates: RankCandidate[] = messages.map((m) => ({
      vendor_id: m.vendor_id,
      vendor_name: m.vendor.name,
      outreach_message_id: m.id,
      quote_min: m.parsed_quote_min,
      quote_max: m.parsed_quote_max,
      quote_amount: m.parsed_quote_amount,
      availability: m.parsed_availability,
      conditions: m.parsed_conditions,
      rating: m.vendor.rating,
      distance_miles: m.vendor.distance_miles,
      response_hours:
        m.sent_at && m.replied_at
          ? Math.max(0, (m.replied_at.getTime() - m.sent_at.getTime()) / 3_600_000)
          : null,
      declined: m.parsed_declined,
      confidence_score: m.confidence_score,
    }));

    // Ranking is deterministic by design: explainable scores, stable weights.
    const ranking = rankQuotes(candidates);

    await prisma.quoteOption.deleteMany({ where: { repair_request_id: row.id, status: "candidate" } });
    const createdQuotes = [];
    for (const opt of ranking.ranked_options) {
      const q = await prisma.quoteOption.create({
        data: {
          repair_request_id: row.id,
          vendor_id: opt.vendor_id,
          outreach_message_id: opt.outreach_message_id,
          quote_min: opt.quote_min,
          quote_max: opt.quote_max,
          quote_amount: opt.quote_amount,
          availability: opt.availability,
          conditions: opt.conditions,
          score: opt.score,
          recommendation_reason: opt.recommendation_reason,
          risk_note: opt.risk_note,
          status: "candidate",
        },
        include: { vendor: true },
      });
      createdQuotes.push(serializeQuote(q));
    }

    if (row.status === "replies_received") {
      await transitionRequest(row.id, request.userId, "quotes_ranked", "ai");
    }
    await audit({
      user_id: request.userId, repair_request_id: row.id, actor: "ai",
      action: "ai_rank_quotes", entity_type: "quote_option",
      after: { total: createdQuotes.length, top3: ranking.top3.map((t) => t.vendor_id) },
    });
    return { quotes: createdQuotes, top3: createdQuotes.slice(0, 3) };
  });

  /** Human-readable progress summary of a request. */
  app.get<{ Params: { id: string } }>("/repair-requests/:id/ai/summary", async (request) => {
    const row = await ownedRequest(request.params.id, request.userId);
    const [outreachCount, replyCount, quoteCount] = await Promise.all([
      prisma.outreachMessage.count({ where: { repair_request_id: row.id } }),
      prisma.outreachMessage.count({ where: { repair_request_id: row.id, status: "replied" } }),
      prisma.quoteOption.count({ where: { repair_request_id: row.id } }),
    ]);
    return {
      request: serializeRepairRequest(row),
      stats: { outreach_drafts: outreachCount, replies: replyCount, quotes: quoteCount },
      summary: row.ai_issue_summary ?? "Not structured yet. Run AI analysis to summarize this request.",
    };
  });
}

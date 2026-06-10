import type { FastifyInstance } from "fastify";
import {
  rankQuotes,
  REQUEST_STATUS_LABELS,
  HAS_CJK,
  detectCategory,
  detectUrgency,
  extractBudget,
  detectChatIntent,
  cleanRawReply,
  type ChatIntent,
  type RankCandidate,
  type RequestStatus,
} from "@repairquote/shared";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { toJson } from "../lib/json";
import {
  serializeRepairRequest,
  serializeVendor,
  serializeOutreach,
  serializeQuote,
} from "../lib/serializers";
import { badRequest } from "../lib/errors";
import { getLLMProvider } from "../services/llm";
import { getVendorProvider } from "../services/vendors";
import { transitionRequest } from "../services/stateMachine";

/**
 * Natural-language chat orchestrator.
 *
 * One endpoint (POST /chat) accepts free-form text (Chinese or English),
 * detects the user's intent and drives the existing pipeline end to end:
 *
 *   new repair description  -> create request + AI structure + vendor search
 *                              + outreach drafts, all in one turn
 *   pasted vendor reply     -> store + AI parse the quote
 *   "compare / rank"        -> deterministic Top-3 ranking
 *   "select N"              -> choose a vendor + next-steps checklist
 *   "status"                -> progress summary
 *
 * Everything reuses the same providers, state machine and audit log as the
 * granular REST endpoints — this is just a conversational front door.
 */

type Intent = ChatIntent;

interface ChatBody {
  message?: string;
  repair_request_id?: string | null;
}

export async function chatRoutes(app: FastifyInstance) {
  app.post<{ Body: ChatBody }>("/chat", { preHandler: [app.authenticate] }, async (request) => {
    const message = (request.body?.message ?? "").trim();
    if (!message) throw badRequest("message is required");
    const zh = HAS_CJK.test(message);

    // Resolve the active request: the one the client is holding, else the
    // user's most recent request that is still in flight.
    let active = request.body?.repair_request_id
      ? await prisma.repairRequest.findFirst({
          where: { id: request.body.repair_request_id, user_id: request.userId },
          include: { property: true, photos: true },
        })
      : null;
    if (!active) {
      active = await prisma.repairRequest.findFirst({
        where: { user_id: request.userId, status: { notIn: ["closed", "cancelled"] } },
        include: { property: true, photos: true },
        orderBy: { updated_at: "desc" },
      });
    }

    const drafts = active
      ? await prisma.outreachMessage.findMany({
          where: { repair_request_id: active.id },
          include: { vendor: true },
          orderBy: { created_at: "asc" },
        })
      : [];

    const intent = detectChatIntent(message, active ? { hasDrafts: drafts.length > 0, vendorNames: drafts.map((d) => d.vendor.name) } : null);

    // -----------------------------------------------------------------------
    // help / clarify
    // -----------------------------------------------------------------------
    if (intent === "help" || intent === "clarify") {
      const reply = zh
        ? [
            "你好！我是维修报价助手，直接用一句话告诉我要修什么就行。我会自动：",
            "① 整理问题 → ② 搜索附近商家 → ③ 生成询价草稿。",
            "你把草稿发给商家后，把对方的回复粘贴给我，我会解析报价；说「对比报价」可得到 Top 3 推荐，说「选择 1」即可选定商家。",
            "",
            "试试这样说：「厨房水龙头一直漏水，比较急，预算 100-300」",
          ].join("\n")
        : [
            "Hi! I'm your repair quote assistant — just describe the repair in one sentence. I'll automatically:",
            "1) structure the issue, 2) search nearby vendors, 3) write outreach drafts.",
            "Send a draft to a vendor, then paste their reply here and I'll parse the quote. Say \"compare quotes\" for a Top 3, and \"select 1\" to pick a vendor.",
            "",
            'Try: "Kitchen faucet keeps dripping, fairly urgent, budget 100-300"',
          ].join("\n");
      return { intent: "help", repair_request_id: active?.id ?? null, reply, data: {} };
    }

    // -----------------------------------------------------------------------
    // status
    // -----------------------------------------------------------------------
    if (intent === "status") {
      if (!active) {
        return {
          intent,
          repair_request_id: null,
          reply: zh
            ? "目前没有进行中的维修请求。直接描述一个新问题即可开始，例如：「卧室插座没电了」。"
            : "No repair request in progress. Just describe a new issue to get started.",
          data: {},
        };
      }
      const replied = drafts.filter((d) => d.status === "replied").length;
      const quotes = await prisma.quoteOption.count({ where: { repair_request_id: active.id } });
      const label = REQUEST_STATUS_LABELS[active.status as RequestStatus] ?? active.status;
      const reply = zh
        ? [
            `当前请求：${active.ai_issue_summary ?? active.problem_description.slice(0, 80)}`,
            `状态：${label}`,
            `询价草稿 ${drafts.length} 份 · 已收到回复 ${replied} 条 · 报价方案 ${quotes} 个`,
            replied > 0 && quotes === 0 ? "下一步：说「对比报价」生成 Top 3 推荐。" : drafts.length > 0 && replied === 0 ? "下一步：把商家的回复粘贴给我。" : "",
          ].filter(Boolean).join("\n")
        : [
            `Current request: ${active.ai_issue_summary ?? active.problem_description.slice(0, 80)}`,
            `Status: ${label}`,
            `${drafts.length} outreach drafts · ${replied} replies · ${quotes} quote options`,
          ].join("\n");
      return {
        intent,
        repair_request_id: active.id,
        reply,
        data: { request: serializeRepairRequest(active), drafts: drafts.map(serializeOutreach) },
      };
    }

    // -----------------------------------------------------------------------
    // pasted vendor reply -> store + parse
    // -----------------------------------------------------------------------
    if (intent === "reply" && active) {
      const target =
        drafts.find((d) => message.toLowerCase().includes(d.vendor.name.toLowerCase())) ??
        drafts.find((d) => !d.raw_reply) ??
        drafts[0];
      const raw = cleanRawReply(message);

      const llm = getLLMProvider();
      const parsed = await llm.parseReply(raw);

      const updated = await prisma.outreachMessage.update({
        where: { id: target.id },
        data: {
          raw_reply: raw,
          replied_at: new Date(),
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
      if (["outreach_drafted", "outreach_in_progress"].includes(active.status)) {
        await transitionRequest(active.id, request.userId, "replies_received", "ai");
      }
      await audit({
        user_id: request.userId, repair_request_id: active.id, actor: "ai",
        action: "ai_parse_reply", entity_type: "outreach_message", entity_id: target.id,
        after: { provider: llm.name, via: "chat", ...parsed },
      });

      const repliedCount = drafts.filter((d) => d.status === "replied" || d.id === target.id).length;
      const priceText =
        parsed.quote_amount != null
          ? parsed.quote_min != null && parsed.quote_max != null
            ? `$${parsed.quote_min} - $${parsed.quote_max}`
            : `$${parsed.quote_amount}`
          : null;
      const reply = zh
        ? [
            `已记录「${updated.vendor.name}」的回复并完成解析：`,
            parsed.declined ? "❌ 对方婉拒了这单。" : priceText ? `💰 报价：${priceText}` : "未识别出明确价格，建议人工确认。",
            parsed.availability ? `🗓️ 可上门时间：${parsed.availability}` : "",
            parsed.conditions ? `⚠️ 附加条件：${parsed.conditions}` : "",
            `解析置信度 ${(parsed.confidence_score * 100).toFixed(0)}%`,
            "",
            repliedCount >= 2 ? "已有多条回复，说「对比报价」即可生成 Top 3 推荐。" : "继续粘贴其他商家的回复，或者说「对比报价」。",
          ].filter(Boolean).join("\n")
        : [
            `Recorded and parsed the reply from "${updated.vendor.name}":`,
            parsed.declined ? "The vendor declined." : priceText ? `Quote: ${priceText}` : "No clear price found — please verify.",
            parsed.availability ? `Availability: ${parsed.availability}` : "",
            parsed.conditions ? `Conditions: ${parsed.conditions}` : "",
            `Confidence ${(parsed.confidence_score * 100).toFixed(0)}%`,
            "",
            repliedCount >= 2 ? 'Say "compare quotes" for a Top 3 ranking.' : 'Paste more replies, or say "compare quotes".',
          ].filter(Boolean).join("\n");

      return {
        intent,
        repair_request_id: active.id,
        reply,
        data: { outreach: serializeOutreach(updated), parsed, llm_provider: llm.name },
      };
    }

    // -----------------------------------------------------------------------
    // rank quotes -> Top 3
    // -----------------------------------------------------------------------
    if (intent === "rank") {
      if (!active) {
        return {
          intent, repair_request_id: null,
          reply: zh ? "还没有进行中的请求，先描述一个维修问题吧。" : "No active request yet — describe a repair first.",
          data: {},
        };
      }
      const messages = await prisma.outreachMessage.findMany({
        where: { repair_request_id: active.id, status: "replied" },
        include: { vendor: true },
      });
      if (messages.length === 0) {
        return {
          intent, repair_request_id: active.id,
          reply: zh
            ? "还没有收到任何商家回复。把草稿发给商家，收到回复后直接粘贴给我即可。"
            : "No vendor replies yet. Send the drafts, then paste replies here.",
          data: {},
        };
      }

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
      const ranking = rankQuotes(candidates);
      if (ranking.ranked_options.length === 0) {
        return {
          intent, repair_request_id: active.id,
          reply: zh
            ? "目前的回复里没有可用报价（可能都婉拒或没有报出价格），再收集几条回复试试。"
            : "No usable quotes among the replies (declined or no price). Collect more replies and try again.",
          data: {},
        };
      }

      await prisma.quoteOption.deleteMany({ where: { repair_request_id: active.id, status: "candidate" } });
      const createdQuotes = [];
      for (const opt of ranking.ranked_options) {
        const q = await prisma.quoteOption.create({
          data: {
            repair_request_id: active.id,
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
      if (active.status === "replies_received") {
        await transitionRequest(active.id, request.userId, "quotes_ranked", "ai");
      }
      await audit({
        user_id: request.userId, repair_request_id: active.id, actor: "ai",
        action: "ai_rank_quotes", entity_type: "quote_option",
        after: { via: "chat", total: createdQuotes.length, top3: ranking.top3.map((t) => t.vendor_id) },
      });

      const top3 = createdQuotes.slice(0, 3);
      const lines = top3.map((q, i) => {
        const price = q.quote_min != null && q.quote_max != null ? `$${q.quote_min}-$${q.quote_max}` : q.quote_amount != null ? `$${q.quote_amount}` : "?";
        return `${i + 1}. ${q.vendor?.name ?? q.vendor_id} · ${price} · ${zh ? "综合得分" : "score"} ${(q.score * 100).toFixed(0)}`;
      });
      const reply = zh
        ? [
            `已对 ${createdQuotes.length} 条报价完成排序（价格35% · 时间25% · 评分15% · 距离15% · 响应10%）：`,
            ...lines,
            "",
            "说「选择 1」即可选定第 1 名。注：报价均为估算，最终价格以上门检查为准。",
          ].join("\n")
        : [
            `Ranked ${createdQuotes.length} quotes (price 35% · availability 25% · rating 15% · distance 15% · response 10%):`,
            ...lines,
            "",
            'Say "select 1" to pick #1. Quotes are estimates — final price may vary after inspection.',
          ].join("\n");

      return { intent, repair_request_id: active.id, reply, data: { quotes: createdQuotes, top3 } };
    }

    // -----------------------------------------------------------------------
    // select N
    // -----------------------------------------------------------------------
    if (intent === "select") {
      if (!active) {
        return {
          intent, repair_request_id: null,
          reply: zh ? "还没有进行中的请求。" : "No active request.",
          data: {},
        };
      }
      const n = Number(message.match(/(\d)/)?.[1] ?? 1);
      const options = await prisma.quoteOption.findMany({
        where: { repair_request_id: active.id },
        include: { vendor: true },
        orderBy: { score: "desc" },
      });
      if (options.length === 0) {
        return {
          intent, repair_request_id: active.id,
          reply: zh ? "还没有报价方案，先说「对比报价」生成排名。" : 'No quote options yet — say "compare quotes" first.',
          data: {},
        };
      }
      const chosen = options[Math.min(Math.max(n, 1), options.length) - 1];
      await prisma.quoteOption.updateMany({
        where: { repair_request_id: active.id, status: "selected" },
        data: { status: "candidate" },
      });
      const updated = await prisma.quoteOption.update({
        where: { id: chosen.id },
        data: { status: "selected" },
        include: { vendor: true },
      });
      if (active.status === "quotes_ranked") {
        await transitionRequest(active.id, request.userId, "vendor_selected", "user");
      }
      await audit({
        user_id: request.userId, repair_request_id: active.id, actor: "user",
        action: "select_vendor", entity_type: "quote_option", entity_id: chosen.id,
        after: { via: "chat", vendor_id: chosen.vendor_id },
      });

      const v = updated.vendor;
      const reply = zh
        ? [
            `已选定「${v?.name}」。接下来建议：`,
            "1. 与商家确认最终价格与上门时间；",
            `2. 此时再提供完整地址${v?.phone ? `（电话：${v.phone}）` : ""}；`,
            "3. 完工后核对收费是否与报价一致。",
            "",
            "随时可以描述新的维修问题开启下一单。",
          ].join("\n")
        : [
            `Selected "${v?.name}". Next steps:`,
            "1. Confirm final price and visit time with the vendor;",
            `2. Share the full address only now${v?.phone ? ` (phone: ${v.phone})` : ""};`,
            "3. Verify the final charge against the quote after the job.",
          ].join("\n");
      return { intent, repair_request_id: active.id, reply, data: { quote: serializeQuote(updated) } };
    }

    // -----------------------------------------------------------------------
    // new repair request -> full pipeline in one turn
    // -----------------------------------------------------------------------
    const user = await prisma.user.findUniqueOrThrow({ where: { id: request.userId } });
    let property = await prisma.property.findFirst({
      where: { user_id: request.userId },
      orderBy: [{ is_default: "desc" }, { created_at: "desc" }],
    });
    if (!property) {
      property = await prisma.property.create({
        data: {
          user_id: request.userId,
          property_name: "My Property",
          address_line1: "(set address in the app)",
          city: "Austin",
          state: "TX",
          zip: "78701",
          property_type: "other",
          is_default: true,
        },
      });
    }

    const category = detectCategory(message);
    const urgency = detectUrgency(message);
    const budget = extractBudget(message);

    const created = await prisma.repairRequest.create({
      data: {
        user_id: request.userId,
        property_id: property.id,
        repair_category: category,
        problem_description: message,
        urgency,
        preferred_time_windows: toJson([]),
        flexible_schedule: true,
        budget_min: budget.min,
        budget_max: budget.max,
        contact_name: user.full_name,
        contact_email: user.email,
        contact_phone: user.phone,
        contact_preference: "sms",
        status: "submitted",
      },
      include: { property: true, photos: true },
    });
    await audit({
      user_id: request.userId, repair_request_id: created.id, actor: "user",
      action: "create_repair_request", entity_type: "repair_request", entity_id: created.id,
      after: { via: "chat" },
    });

    // Step 1: AI structure
    const llm = getLLMProvider();
    const structure = await llm.structureRequest({
      repair_category: category,
      problem_description: message,
      urgency,
      photo_count: 0,
      city: property.city,
      state: property.state,
      zip: property.zip,
    });
    await prisma.repairRequest.update({
      where: { id: created.id },
      data: {
        ai_issue_summary: structure.issue_summary,
        ai_suggested_vendor_type: structure.suggested_vendor_type,
        ai_search_terms_json: toJson(structure.search_terms),
        ai_missing_details_json: toJson(structure.missing_details),
        ai_risk_flags_json: toJson(structure.risk_flags),
        repair_category: structure.normalized_category,
      },
    });
    await transitionRequest(created.id, request.userId, "structured", "ai");
    await audit({
      user_id: request.userId, repair_request_id: created.id, actor: "ai",
      action: "ai_structure", entity_type: "repair_request", entity_id: created.id,
      after: { provider: llm.name, via: "chat", ...structure },
    });

    // Step 2: vendor search
    const provider = getVendorProvider();
    const results = await provider.searchVendors({
      repair_request_id: created.id,
      category: structure.normalized_category,
      search_terms: structure.search_terms,
      city: property.city,
      state: property.state,
      zip: property.zip,
      latitude: property.latitude,
      longitude: property.longitude,
      radius_miles: 25,
    });
    const vendors = [];
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      const vendor = await prisma.vendor.upsert({
        where: { source_source_id: { source: r.source, source_id: r.source_id } },
        update: {
          name: r.name, phone: r.phone, email: r.email, website: r.website,
          address: r.address, city: r.city, state: r.state, zip: r.zip,
          latitude: r.latitude, longitude: r.longitude,
          rating: r.rating, review_count: r.review_count, distance_miles: r.distance_miles,
        },
        create: { ...r },
      });
      const link = await prisma.repairRequestVendor.upsert({
        where: { repair_request_id_vendor_id: { repair_request_id: created.id, vendor_id: vendor.id } },
        update: { search_rank: i + 1 },
        create: { repair_request_id: created.id, vendor_id: vendor.id, search_rank: i + 1 },
      });
      vendors.push(serializeVendor(vendor, link));
    }
    if (vendors.length > 0) {
      await transitionRequest(created.id, request.userId, "vendors_found", "system");
      await audit({
        user_id: request.userId, repair_request_id: created.id, actor: "system",
        action: "vendor_search", entity_type: "vendor",
        after: { provider: provider.name, via: "chat", count: vendors.length, category: structure.normalized_category },
      });
    }

    // Step 3: outreach drafts for the top vendors
    const targets = vendors.slice(0, 3);
    const newDrafts = [];
    for (const v of targets) {
      const draft = await llm.generateOutreach({
        issue_summary: structure.issue_summary,
        city: property.city,
        state: property.state,
        preferred_time_windows: [],
        budget_min: budget.min,
        budget_max: budget.max,
        vendor_name: v.name,
        channel: "sms_draft",
        contact_name: user.full_name.split(" ")[0] ?? null,
      });
      const row = await prisma.outreachMessage.create({
        data: {
          repair_request_id: created.id,
          vendor_id: v.id,
          channel: draft.channel,
          subject: draft.subject ?? null,
          message_body: draft.body,
          status: "draft",
        },
        include: { vendor: true },
      });
      await prisma.repairRequestVendor.update({
        where: { repair_request_id_vendor_id: { repair_request_id: created.id, vendor_id: v.id } },
        data: { selected_for_outreach: true },
      });
      newDrafts.push(serializeOutreach(row));
    }
    if (newDrafts.length > 0) {
      await transitionRequest(created.id, request.userId, "outreach_drafted", "ai");
      await audit({
        user_id: request.userId, repair_request_id: created.id, actor: "ai",
        action: "ai_generate_outreach", entity_type: "outreach_message",
        after: { via: "chat", count: newDrafts.length, channel: "sms_draft" },
      });
    }

    const finalRow = await prisma.repairRequest.findUniqueOrThrow({
      where: { id: created.id },
      include: { property: true, photos: true },
    });

    const sourceNote = provider.name === "mock"
      ? (zh ? "演示数据（虚构商家）" : "demo data (fictional vendors)")
      : provider.name;
    const reply = zh
      ? [
          "已为你完成整个询价准备流程：",
          "",
          `📋 问题整理：${structure.issue_summary}`,
          `🔧 建议师傅类型：${structure.suggested_vendor_type} · 紧急程度：${urgency}`,
          ...(structure.risk_flags.length > 0 ? [`⚠️ 风险提示：${structure.risk_flags[0]}`] : []),
          `🔍 找到 ${vendors.length} 家商家（来源：${sourceNote}），已为评分最高的 ${newDrafts.length} 家生成询价草稿。`,
          "",
          "下一步：复制下方草稿发送给商家；收到回复后直接粘贴给我（如「商家回复：can do tomorrow, $150-$200」），我会自动解析报价。",
          ...(structure.missing_details.length > 0 ? ["", `💡 补充这些信息能拿到更准的报价：${structure.missing_details.slice(0, 2).join("；")}`] : []),
        ].join("\n")
      : [
          "Your quote-gathering workflow is ready:",
          "",
          `Summary: ${structure.issue_summary}`,
          `Suggested vendor: ${structure.suggested_vendor_type} · Urgency: ${urgency}`,
          ...(structure.risk_flags.length > 0 ? [`Risk: ${structure.risk_flags[0]}`] : []),
          `Found ${vendors.length} vendors (${sourceNote}); generated ${newDrafts.length} outreach drafts for the top-rated ones.`,
          "",
          "Next: copy a draft below and send it to the vendor. Paste replies here and I'll parse the quotes automatically.",
        ].join("\n");

    return {
      intent: "new_request" as Intent,
      repair_request_id: created.id,
      reply,
      data: {
        request: serializeRepairRequest(finalRow),
        structure,
        vendors,
        drafts: newDrafts,
        llm_provider: llm.name,
        vendor_disclaimer:
          provider.name === "mock"
            ? "Demo data. These are fictional vendors for testing."
            : `Results provided via the official ${provider.name} API.`,
      },
    };
  });
}

import type { FastifyInstance } from "fastify";
import {
  OutreachCreateSchema,
  OutreachUpdateSchema,
  PasteReplySchema,
  ManualParsedReplyPatchSchema,
} from "@repairquote/shared";
import { env } from "../env";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { serializeOutreach } from "../lib/serializers";
import { notFound, badRequest, forbidden } from "../lib/errors";
import { getSmsProvider } from "../services/sms";
import { transitionRequest } from "../services/stateMachine";

async function ownedOutreach(id: string, userId: string) {
  const row = await prisma.outreachMessage.findFirst({
    where: { id, repair_request: { user_id: userId } },
    include: { vendor: true, repair_request: true },
  });
  if (!row) throw notFound("Outreach message not found");
  return row;
}

export async function outreachRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get<{ Params: { id: string } }>("/repair-requests/:id/outreach", async (request) => {
    const owned = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!owned) throw notFound("Repair request not found");
    const rows = await prisma.outreachMessage.findMany({
      where: { repair_request_id: owned.id },
      include: { vendor: true },
      orderBy: { created_at: "asc" },
    });
    return rows.map(serializeOutreach);
  });

  /** Manually create empty drafts for vendors (without AI generation). */
  app.post<{ Params: { id: string } }>("/repair-requests/:id/outreach", async (request, reply) => {
    const body = OutreachCreateSchema.parse(request.body);
    const owned = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!owned) throw notFound("Repair request not found");

    const created = [];
    for (const vendorId of body.vendor_ids) {
      const existing = await prisma.outreachMessage.findFirst({
        where: { repair_request_id: owned.id, vendor_id: vendorId },
      });
      if (existing) { created.push(existing); continue; }
      const row = await prisma.outreachMessage.create({
        data: {
          repair_request_id: owned.id,
          vendor_id: vendorId,
          channel: body.channel,
          message_body: "",
          status: "draft",
        },
        include: { vendor: true },
      });
      created.push(row);
    }
    return reply.code(201).send(created.map(serializeOutreach));
  });

  /** Edit a draft (user always has final say over AI text). */
  app.patch<{ Params: { id: string } }>("/outreach/:id", async (request) => {
    const body = OutreachUpdateSchema.parse(request.body);
    const row = await ownedOutreach(request.params.id, request.userId);
    if (!["draft", "blocked"].includes(row.status)) {
      throw badRequest("Only drafts can be edited");
    }
    const updated = await prisma.outreachMessage.update({
      where: { id: row.id },
      data: { ...(body.message_body !== undefined ? { message_body: body.message_body } : {}), ...(body.channel ? { channel: body.channel } : {}) },
      include: { vendor: true },
    });
    await audit({
      user_id: request.userId, repair_request_id: row.repair_request_id, actor: "user",
      action: "edit_outreach_draft", entity_type: "outreach_message", entity_id: row.id,
    });
    return serializeOutreach(updated);
  });

  /** User copied the draft and sent it themselves (manual mode). */
  app.post<{ Params: { id: string } }>("/outreach/:id/mark-sent", async (request) => {
    const row = await ownedOutreach(request.params.id, request.userId);
    const updated = await prisma.outreachMessage.update({
      where: { id: row.id },
      data: { status: "manually_sent", sent_at: new Date() },
      include: { vendor: true },
    });
    if (["outreach_drafted"].includes(row.repair_request.status)) {
      await transitionRequest(row.repair_request_id, request.userId, "outreach_in_progress", "user");
    }
    await audit({
      user_id: request.userId, repair_request_id: row.repair_request_id, actor: "user",
      action: "mark_sent_manually", entity_type: "outreach_message", entity_id: row.id,
    });
    return serializeOutreach(updated);
  });

  /**
   * COMPLIANCE-CRITICAL: live sending.
   * Blocked unless every guard passes. Every blocked attempt is audit-logged.
   * v1 ships with MockSmsProvider, so even a fully "allowed" send returns a
   * polite "disabled in this build" message.
   */
  app.post<{ Params: { id: string } }>("/outreach/:id/send-live", async (request) => {
    const row = await ownedOutreach(request.params.id, request.userId);

    const block = async (reason: string) => {
      await prisma.outreachMessage.update({ where: { id: row.id }, data: { status: "blocked" } });
      await audit({
        user_id: request.userId, repair_request_id: row.repair_request_id, actor: "system",
        action: "live_send_blocked", entity_type: "outreach_message", entity_id: row.id,
        after: { reason, vendor_id: row.vendor_id, consent_status: row.vendor.consent_status },
      });
      throw forbidden(reason);
    };

    if (env.OUTREACH_MODE !== "live") {
      await block("Live outreach is disabled (OUTREACH_MODE is not 'live'). Copy the draft and send it manually.");
    }
    if (!env.ENABLE_LIVE_OUTREACH) {
      await block("Live outreach is disabled in this build (ENABLE_LIVE_OUTREACH=false).");
    }
    if (row.vendor.consent_status !== "opted_in") {
      await block("This vendor has not opted in to receive messages. Live sending requires explicit opt-in.");
    }
    if (row.channel === "sms_draft" && !env.A2P_REGISTRATION_CONFIGURED) {
      await block("US SMS requires A2P 10DLC campaign registration. Configure A2P before enabling live SMS.");
    }

    const sms = getSmsProvider();
    const result = await sms.send(row.vendor.phone ?? "", row.message_body);
    if (!result.ok) {
      await audit({
        user_id: request.userId, repair_request_id: row.repair_request_id, actor: "system",
        action: "live_send_provider_declined", entity_type: "outreach_message", entity_id: row.id,
        after: result,
      });
      return { ok: false, message: result.message };
    }

    const updated = await prisma.outreachMessage.update({
      where: { id: row.id },
      data: { status: "live_sent", sent_at: new Date() },
      include: { vendor: true },
    });
    await audit({
      user_id: request.userId, repair_request_id: row.repair_request_id, actor: "system",
      action: "live_send_success", entity_type: "outreach_message", entity_id: row.id,
    });
    return { ok: true, outreach: serializeOutreach(updated) };
  });

  /** Paste a vendor's reply (then call /outreach/:id/ai/parse-reply). */
  app.post<{ Params: { id: string } }>("/outreach/:id/paste-reply", async (request) => {
    const body = PasteReplySchema.parse(request.body);
    const row = await ownedOutreach(request.params.id, request.userId);

    const updated = await prisma.outreachMessage.update({
      where: { id: row.id },
      data: {
        raw_reply: body.raw_reply,
        reply_notes: body.notes ?? null,
        replied_at: body.replied_at ? new Date(body.replied_at) : new Date(),
      },
      include: { vendor: true },
    });
    await audit({
      user_id: request.userId, repair_request_id: row.repair_request_id, actor: "user",
      action: "paste_reply", entity_type: "outreach_message", entity_id: row.id,
    });
    return serializeOutreach(updated);
  });

  /** Manual correction of AI-parsed reply fields ("Needs review" flow). */
  app.patch<{ Params: { id: string } }>("/outreach/:id/parsed", async (request) => {
    const body = ManualParsedReplyPatchSchema.parse(request.body);
    const row = await ownedOutreach(request.params.id, request.userId);
    const updated = await prisma.outreachMessage.update({
      where: { id: row.id },
      data: { ...body, confidence_score: 1, status: "replied" },
      include: { vendor: true },
    });
    await audit({
      user_id: request.userId, repair_request_id: row.repair_request_id, actor: "user",
      action: "manual_correct_parsed_reply", entity_type: "outreach_message", entity_id: row.id,
      before: row, after: updated,
    });
    return serializeOutreach(updated);
  });
}

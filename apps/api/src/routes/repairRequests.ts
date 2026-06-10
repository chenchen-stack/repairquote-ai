import type { FastifyInstance } from "fastify";
import {
  RepairRequestCreateSchema,
  RepairRequestUpdateSchema,
  REQUEST_STATUSES,
  type RequestStatus,
} from "@repairquote/shared";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { toJson } from "../lib/json";
import { serializeRepairRequest } from "../lib/serializers";
import { notFound, badRequest } from "../lib/errors";
import { isValidTransition, transitionRequest } from "../services/stateMachine";

export async function repairRequestRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get<{ Querystring: { property_id?: string; category?: string; status?: string } }>(
    "/repair-requests",
    async (request) => {
      const { property_id, category, status } = request.query;
      const rows = await prisma.repairRequest.findMany({
        where: {
          user_id: request.userId,
          ...(property_id ? { property_id } : {}),
          ...(category ? { repair_category: category } : {}),
          ...(status ? { status } : {}),
        },
        include: { property: true, photos: true },
        orderBy: { created_at: "desc" },
      });
      return rows.map(serializeRepairRequest);
    }
  );

  app.post("/repair-requests", async (request, reply) => {
    const body = RepairRequestCreateSchema.parse(request.body);
    if (body.budget_min != null && body.budget_max != null && body.budget_min > body.budget_max) {
      throw badRequest("budget_min cannot be greater than budget_max");
    }
    const property = await prisma.property.findFirst({
      where: { id: body.property_id, user_id: request.userId },
    });
    if (!property) throw badRequest("Property not found or does not belong to you");

    const created = await prisma.repairRequest.create({
      data: {
        user_id: request.userId,
        property_id: body.property_id,
        repair_category: body.repair_category,
        problem_description: body.problem_description,
        urgency: body.urgency,
        preferred_time_windows: toJson(body.preferred_time_windows),
        flexible_schedule: body.flexible_schedule,
        budget_min: body.budget_min ?? null,
        budget_max: body.budget_max ?? null,
        contact_name: body.contact_name,
        contact_email: body.contact_email,
        contact_phone: body.contact_phone ?? null,
        contact_preference: body.contact_preference,
        status: "submitted",
      },
      include: { property: true, photos: true },
    });
    await audit({
      user_id: request.userId, repair_request_id: created.id, actor: "user",
      action: "create_repair_request", entity_type: "repair_request", entity_id: created.id,
    });
    return reply.code(201).send(serializeRepairRequest(created));
  });

  app.get<{ Params: { id: string } }>("/repair-requests/:id", async (request) => {
    const row = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
      include: { property: true, photos: true },
    });
    if (!row) throw notFound("Repair request not found");
    return serializeRepairRequest(row);
  });

  app.patch<{ Params: { id: string } }>("/repair-requests/:id", async (request) => {
    const body = RepairRequestUpdateSchema.parse(request.body);
    const existing = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!existing) throw notFound("Repair request not found");

    // Status changes go through the state machine; everything else is a plain edit.
    if (body.status !== undefined) {
      if (!REQUEST_STATUSES.includes(body.status as RequestStatus) || !isValidTransition(existing.status, body.status)) {
        throw badRequest(`Illegal status transition: ${existing.status} -> ${body.status}`);
      }
      await transitionRequest(existing.id, request.userId, body.status as RequestStatus, "user");
    }

    const updated = await prisma.repairRequest.update({
      where: { id: existing.id },
      data: {
        ...(body.repair_category ? { repair_category: body.repair_category } : {}),
        ...(body.problem_description ? { problem_description: body.problem_description } : {}),
        ...(body.urgency ? { urgency: body.urgency } : {}),
        ...(body.preferred_time_windows ? { preferred_time_windows: toJson(body.preferred_time_windows) } : {}),
        ...(body.flexible_schedule !== undefined ? { flexible_schedule: body.flexible_schedule } : {}),
        ...(body.budget_min !== undefined ? { budget_min: body.budget_min } : {}),
        ...(body.budget_max !== undefined ? { budget_max: body.budget_max } : {}),
        ...(body.ai_issue_summary !== undefined ? { ai_issue_summary: body.ai_issue_summary } : {}),
        ...(body.ai_suggested_vendor_type !== undefined ? { ai_suggested_vendor_type: body.ai_suggested_vendor_type } : {}),
      },
      include: { property: true, photos: true },
    });
    await audit({
      user_id: request.userId, repair_request_id: updated.id, actor: "user",
      action: "update_repair_request", entity_type: "repair_request", entity_id: updated.id,
      before: existing, after: updated,
    });
    return serializeRepairRequest(updated);
  });

  app.delete<{ Params: { id: string } }>("/repair-requests/:id", async (request) => {
    const existing = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!existing) throw notFound("Repair request not found");
    await prisma.repairRequest.delete({ where: { id: existing.id } });
    await audit({
      user_id: request.userId, actor: "user", action: "delete_repair_request",
      entity_type: "repair_request", entity_id: existing.id, before: existing,
    });
    return { ok: true };
  });
}

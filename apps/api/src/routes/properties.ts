import type { FastifyInstance } from "fastify";
import { PropertyCreateSchema, PropertyUpdateSchema } from "@repairquote/shared";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { serializeProperty } from "../lib/serializers";
import { notFound, badRequest } from "../lib/errors";

export async function propertyRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/properties", async (request) => {
    const rows = await prisma.property.findMany({
      where: { user_id: request.userId },
      orderBy: [{ is_default: "desc" }, { created_at: "desc" }],
    });
    return rows.map(serializeProperty);
  });

  app.post("/properties", async (request, reply) => {
    const body = PropertyCreateSchema.parse(request.body);
    const property = await prisma.$transaction(async (tx) => {
      if (body.is_default) {
        await tx.property.updateMany({ where: { user_id: request.userId }, data: { is_default: false } });
      }
      const count = await tx.property.count({ where: { user_id: request.userId } });
      return tx.property.create({
        data: {
          ...body,
          state: body.state.toUpperCase(),
          user_id: request.userId,
          is_default: body.is_default ?? count === 0, // first property becomes default
        },
      });
    });
    await audit({
      user_id: request.userId, actor: "user", action: "create_property",
      entity_type: "property", entity_id: property.id,
    });
    return reply.code(201).send(serializeProperty(property));
  });

  app.get<{ Params: { id: string } }>("/properties/:id", async (request) => {
    const property = await prisma.property.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!property) throw notFound("Property not found");
    return serializeProperty(property);
  });

  app.patch<{ Params: { id: string } }>("/properties/:id", async (request) => {
    const body = PropertyUpdateSchema.parse(request.body);
    const existing = await prisma.property.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!existing) throw notFound("Property not found");

    const updated = await prisma.$transaction(async (tx) => {
      if (body.is_default) {
        await tx.property.updateMany({ where: { user_id: request.userId }, data: { is_default: false } });
      }
      return tx.property.update({
        where: { id: existing.id },
        data: { ...body, ...(body.state ? { state: body.state.toUpperCase() } : {}) },
      });
    });
    await audit({
      user_id: request.userId, actor: "user", action: "update_property",
      entity_type: "property", entity_id: updated.id, before: existing, after: updated,
    });
    return serializeProperty(updated);
  });

  app.delete<{ Params: { id: string } }>("/properties/:id", async (request) => {
    const existing = await prisma.property.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!existing) throw notFound("Property not found");
    const inUse = await prisma.repairRequest.count({
      where: { property_id: existing.id, status: { notIn: ["closed", "cancelled"] } },
    });
    if (inUse > 0) throw badRequest("This property has active repair requests. Close or cancel them first.");

    await prisma.property.delete({ where: { id: existing.id } });
    await audit({
      user_id: request.userId, actor: "user", action: "delete_property",
      entity_type: "property", entity_id: existing.id, before: existing,
    });
    return { ok: true };
  });
}

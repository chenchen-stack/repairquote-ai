import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma";
import { serializeAudit } from "../lib/serializers";
import { notFound } from "../lib/errors";

export async function auditRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get<{ Params: { id: string } }>("/repair-requests/:id/audit", async (request) => {
    const owned = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!owned) throw notFound("Repair request not found");
    const rows = await prisma.auditLog.findMany({
      where: { repair_request_id: owned.id },
      orderBy: { created_at: "asc" },
      take: 200,
    });
    return rows.map(serializeAudit);
  });

  /** Admin console feed (all logs). Not exposed in the mobile app UI. */
  app.get("/audit-logs", async () => {
    const rows = await prisma.auditLog.findMany({
      orderBy: { created_at: "desc" },
      take: 200,
    });
    return rows.map(serializeAudit);
  });
}

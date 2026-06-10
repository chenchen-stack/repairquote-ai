import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { serializeQuote } from "../lib/serializers";
import { notFound } from "../lib/errors";
import { transitionRequest } from "../services/stateMachine";

export async function quoteRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get<{ Params: { id: string } }>("/repair-requests/:id/quotes", async (request) => {
    const owned = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!owned) throw notFound("Repair request not found");
    const rows = await prisma.quoteOption.findMany({
      where: { repair_request_id: owned.id },
      include: { vendor: true },
      orderBy: { score: "desc" },
    });
    return rows.map(serializeQuote);
  });

  app.post<{ Params: { id: string } }>("/quotes/:id/select", async (request) => {
    const quote = await prisma.quoteOption.findFirst({
      where: { id: request.params.id, repair_request: { user_id: request.userId } },
      include: { repair_request: true, vendor: true },
    });
    if (!quote) throw notFound("Quote not found");

    await prisma.quoteOption.updateMany({
      where: { repair_request_id: quote.repair_request_id, status: "selected" },
      data: { status: "candidate" },
    });
    const updated = await prisma.quoteOption.update({
      where: { id: quote.id },
      data: { status: "selected" },
      include: { vendor: true },
    });
    if (quote.repair_request.status === "quotes_ranked") {
      await transitionRequest(quote.repair_request_id, request.userId, "vendor_selected", "user");
    }
    await audit({
      user_id: request.userId, repair_request_id: quote.repair_request_id, actor: "user",
      action: "select_vendor", entity_type: "quote_option", entity_id: quote.id,
      after: { vendor_id: quote.vendor_id },
    });
    return serializeQuote(updated);
  });

  app.post<{ Params: { id: string } }>("/quotes/:id/save", async (request) => {
    const quote = await prisma.quoteOption.findFirst({
      where: { id: request.params.id, repair_request: { user_id: request.userId } },
    });
    if (!quote) throw notFound("Quote not found");
    const updated = await prisma.quoteOption.update({
      where: { id: quote.id },
      data: { status: "saved" },
      include: { vendor: true },
    });
    return serializeQuote(updated);
  });
}

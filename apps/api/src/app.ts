import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import path from "node:path";
import fs from "node:fs";
import { ZodError } from "zod";
import { env } from "./env";
import { HttpError } from "./lib/errors";
import { prisma } from "./lib/prisma";
import { authRoutes } from "./routes/auth";
import { propertyRoutes } from "./routes/properties";
import { repairRequestRoutes } from "./routes/repairRequests";
import { photoRoutes } from "./routes/photos";
import { aiRoutes } from "./routes/ai";
import { vendorRoutes } from "./routes/vendors";
import { outreachRoutes } from "./routes/outreach";
import { quoteRoutes } from "./routes/quotes";
import { legalRoutes } from "./routes/legal";
import { auditRoutes } from "./routes/audit";
import { chatRoutes } from "./routes/chat";
import { getLLMProviderInfo } from "./services/llm";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string };
    user: { sub: string };
  }
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    userId: string;
  }
}

export const UPLOADS_DIR = path.join(process.cwd(), "uploads");

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: env.NODE_ENV !== "test" ? { level: "info" } : false,
  });

  await app.register(cors, { origin: true });
  await app.register(jwt, { secret: env.JWT_SECRET });
  await app.register(multipart, {
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  });

  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  await app.register(fastifyStatic, { root: UPLOADS_DIR, prefix: "/uploads/" });

  app.decorate("authenticate", async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
      const userId = request.user.sub;
      const user = await prisma.user.findFirst({ where: { id: userId, deleted_at: null } });
      if (!user) {
        return reply.code(401).send({ statusCode: 401, error: "Unauthorized", message: "Account no longer exists" });
      }
      request.userId = userId;
    } catch (err) {
      if (!reply.sent) {
        return reply.code(401).send({ statusCode: 401, error: "Unauthorized", message: "Invalid or missing token" });
      }
      throw err;
    }
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        statusCode: 400,
        error: "ValidationError",
        message: error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join("; "),
      });
    }
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({
        statusCode: error.statusCode,
        error: error.name,
        message: error.message,
      });
    }
    app.log.error(error);
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    return reply.code(status).send({
      statusCode: status,
      error: "InternalServerError",
      message: status === 500 ? "Something went wrong" : error.message,
    });
  });

  app.get("/health", async () => ({
    ok: true,
    vendor_provider: env.VENDOR_PROVIDER,
    outreach_mode: env.OUTREACH_MODE,
    llm: getLLMProviderInfo(),
  }));

  // Standalone natural-language chat UI (single static page, no build step).
  const chatPage = path.join(process.cwd(), "public", "chat.html");
  app.get("/chat-ui", async (_request, reply) => {
    if (!fs.existsSync(chatPage)) {
      return reply.code(404).send({ statusCode: 404, error: "NotFound", message: "chat.html is missing" });
    }
    return reply.type("text/html; charset=utf-8").send(fs.createReadStream(chatPage));
  });

  await app.register(authRoutes);
  await app.register(propertyRoutes);
  await app.register(repairRequestRoutes);
  await app.register(photoRoutes);
  await app.register(aiRoutes);
  await app.register(vendorRoutes);
  await app.register(outreachRoutes);
  await app.register(quoteRoutes);
  await app.register(legalRoutes);
  await app.register(auditRoutes);
  await app.register(chatRoutes);

  return app;
}

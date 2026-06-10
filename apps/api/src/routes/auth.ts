import type { FastifyInstance } from "fastify";
import bcrypt from "bcryptjs";
import {
  SignupSchema,
  LoginSchema,
  ForgotPasswordSchema,
  UpdateMeSchema,
  DeleteMeSchema,
} from "@repairquote/shared";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { serializeUser } from "../lib/serializers";
import { badRequest, unauthorized } from "../lib/errors";

export async function authRoutes(app: FastifyInstance) {
  app.post("/auth/signup", async (request, reply) => {
    const body = SignupSchema.parse(request.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (existing && !existing.deleted_at) throw badRequest("An account with this email already exists");
    if (existing?.deleted_at) throw badRequest("This email belonged to a deleted account. Contact support.");

    const password_hash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        email: body.email.toLowerCase(),
        password_hash,
        full_name: body.full_name,
        phone: body.phone ?? null,
      },
    });
    await audit({ user_id: user.id, actor: "user", action: "signup", entity_type: "user", entity_id: user.id });

    const token = app.jwt.sign({ sub: user.id }, { expiresIn: "30d" });
    return reply.code(201).send({ token, user: serializeUser(user) });
  });

  app.post("/auth/login", async (request) => {
    const body = LoginSchema.parse(request.body);
    const user = await prisma.user.findFirst({ where: { email: body.email.toLowerCase(), deleted_at: null } });
    if (!user) throw unauthorized("Invalid email or password");
    const ok = await bcrypt.compare(body.password, user.password_hash);
    if (!ok) throw unauthorized("Invalid email or password");

    const token = app.jwt.sign({ sub: user.id }, { expiresIn: "30d" });
    return { token, user: serializeUser(user) };
  });

  // Stateless JWT: logout is client-side token disposal; endpoint exists for
  // future token revocation and to keep the mobile client API symmetric.
  app.post("/auth/logout", { preHandler: [app.authenticate] }, async () => ({ ok: true }));

  // v1: acknowledges the request without disclosing whether the email exists.
  // TODO(v2): send a real reset email via a transactional email provider.
  app.post("/auth/forgot-password", async (request) => {
    ForgotPasswordSchema.parse(request.body);
    return { ok: true, message: "If an account exists for this email, reset instructions will be sent." };
  });

  app.get("/me", { preHandler: [app.authenticate] }, async (request) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: request.userId } });
    return serializeUser(user);
  });

  app.patch("/me", { preHandler: [app.authenticate] }, async (request) => {
    const body = UpdateMeSchema.parse(request.body);
    const user = await prisma.user.update({
      where: { id: request.userId },
      data: { ...(body.full_name ? { full_name: body.full_name } : {}), phone: body.phone },
    });
    await audit({ user_id: user.id, actor: "user", action: "update_profile", entity_type: "user", entity_id: user.id });
    return serializeUser(user);
  });

  /**
   * App Store requirement: in-app account deletion.
   * Personal data is deleted or anonymized; audit logs are retained in
   * anonymized form for legal/security purposes and flagged as such.
   */
  app.delete("/me", { preHandler: [app.authenticate] }, async (request) => {
    DeleteMeSchema.parse(request.body ?? {});
    const userId = request.userId;

    await prisma.$transaction(async (tx) => {
      const requestIds = (
        await tx.repairRequest.findMany({ where: { user_id: userId }, select: { id: true } })
      ).map((r) => r.id);

      await tx.quoteOption.deleteMany({ where: { repair_request_id: { in: requestIds } } });
      await tx.outreachMessage.deleteMany({ where: { repair_request_id: { in: requestIds } } });
      await tx.repairRequestVendor.deleteMany({ where: { repair_request_id: { in: requestIds } } });
      await tx.repairPhoto.deleteMany({ where: { repair_request_id: { in: requestIds } } });
      // Audit logs are retained but detached from request rows we delete.
      await tx.auditLog.updateMany({
        where: { repair_request_id: { in: requestIds } },
        data: { repair_request_id: null },
      });
      await tx.repairRequest.deleteMany({ where: { user_id: userId } });
      await tx.property.deleteMany({ where: { user_id: userId } });

      // Anonymize rather than hard-delete the user row so retained audit logs
      // stay internally consistent without holding personal data.
      await tx.user.update({
        where: { id: userId },
        data: {
          email: `deleted-${userId}@anonymized.invalid`,
          full_name: "[anonymized]",
          phone: null,
          password_hash: "deleted",
          deleted_at: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          user_id: userId,
          actor: "user",
          action: "delete_account_anonymized",
          entity_type: "user",
          entity_id: userId,
          after_json: JSON.stringify({ anonymized: true }),
        },
      });
    });

    return { ok: true, message: "Account deleted. Personal data removed or anonymized." };
  });

  /** GDPR/CCPA-style data export. */
  app.get("/me/export", { preHandler: [app.authenticate] }, async (request) => {
    const userId = request.userId;
    const [user, properties, requests, outreach, quotes] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.property.findMany({ where: { user_id: userId } }),
      prisma.repairRequest.findMany({ where: { user_id: userId }, include: { photos: true } }),
      prisma.outreachMessage.findMany({ where: { repair_request: { user_id: userId } } }),
      prisma.quoteOption.findMany({ where: { repair_request: { user_id: userId } } }),
    ]);
    return {
      exported_at: new Date().toISOString(),
      user: user ? serializeUser(user) : null,
      properties,
      repair_requests: requests,
      outreach_messages: outreach,
      quote_options: quotes,
    };
  });
}

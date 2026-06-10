import type { FastifyInstance } from "fastify";
import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { MAX_PHOTOS_PER_REQUEST } from "@repairquote/shared";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { serializePhoto } from "../lib/serializers";
import { notFound, badRequest } from "../lib/errors";
import { UPLOADS_DIR } from "../app";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);

export async function photoRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  /**
   * Multipart upload, stored on local disk for the demo and served from
   * /uploads. Production should swap this for signed uploads to S3 /
   * Supabase Storage / Cloudflare R2 — the client API stays identical.
   */
  app.post<{ Params: { id: string } }>("/repair-requests/:id/photos", async (request, reply) => {
    const repairRequest = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
      include: { photos: true },
    });
    if (!repairRequest) throw notFound("Repair request not found");
    if (repairRequest.photos.length >= MAX_PHOTOS_PER_REQUEST) {
      throw badRequest(`Maximum ${MAX_PHOTOS_PER_REQUEST} photos per request`);
    }

    const file = await request.file();
    if (!file) throw badRequest("No file uploaded");
    if (!ALLOWED_MIME.has(file.mimetype)) throw badRequest("Only JPEG/PNG/WebP/HEIC images are allowed");

    const ext = path.extname(file.filename || "") || ".jpg";
    const safeName = `${crypto.randomUUID()}${ext}`;
    const buffer = await file.toBuffer();
    await fs.writeFile(path.join(UPLOADS_DIR, safeName), buffer);

    const photo = await prisma.repairPhoto.create({
      data: {
        repair_request_id: repairRequest.id,
        file_url: `/uploads/${safeName}`,
        file_name: file.filename || safeName,
        mime_type: file.mimetype,
      },
    });
    await audit({
      user_id: request.userId, repair_request_id: repairRequest.id, actor: "user",
      action: "upload_photo", entity_type: "repair_photo", entity_id: photo.id,
    });
    return reply.code(201).send(serializePhoto(photo));
  });

  app.delete<{ Params: { id: string } }>("/photos/:id", async (request) => {
    const photo = await prisma.repairPhoto.findFirst({
      where: { id: request.params.id, repair_request: { user_id: request.userId } },
    });
    if (!photo) throw notFound("Photo not found");

    await prisma.repairPhoto.delete({ where: { id: photo.id } });
    if (photo.file_url.startsWith("/uploads/")) {
      await fs.unlink(path.join(UPLOADS_DIR, path.basename(photo.file_url))).catch(() => {});
    }
    await audit({
      user_id: request.userId, repair_request_id: photo.repair_request_id, actor: "user",
      action: "delete_photo", entity_type: "repair_photo", entity_id: photo.id,
    });
    return { ok: true };
  });
}

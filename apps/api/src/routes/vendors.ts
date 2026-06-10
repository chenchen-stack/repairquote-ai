import type { FastifyInstance } from "fastify";
import {
  VendorSearchSchema,
  VendorConsentUpdateSchema,
  CsvImportSchema,
  SelectVendorsSchema,
  VendorRowSchema,
} from "@repairquote/shared";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { serializeVendor } from "../lib/serializers";
import { notFound, badRequest } from "../lib/errors";
import { getVendorProvider } from "../services/vendors";
import { transitionRequest } from "../services/stateMachine";

/** Minimal CSV parser (header row + comma separation, quoted fields supported). */
function parseCsv(text: string): Array<Record<string, string>> {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(cur); cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  };
  const headers = parseLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  return lines.slice(1).map((line) => {
    const values = parseLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = values[i] ?? ""; });
    return row;
  });
}

export async function vendorRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get<{ Querystring: { category?: string; city?: string; source?: string } }>(
    "/vendors",
    async (request) => {
      const { category, city, source } = request.query;
      const rows = await prisma.vendor.findMany({
        where: {
          ...(category ? { category } : {}),
          ...(city ? { city: { contains: city } } : {}),
          ...(source ? { source } : {}),
        },
        take: 100,
        orderBy: { rating: "desc" },
      });
      return rows.map((v) => serializeVendor(v));
    }
  );

  /**
   * Search vendors via the configured provider (mock/google/yelp/csv),
   * persist normalized results, and optionally link them to a repair request.
   */
  app.post("/vendors/search", async (request) => {
    const input = VendorSearchSchema.parse(request.body);
    const provider = getVendorProvider();
    const results = await provider.searchVendors(input);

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

      let link = null;
      if (input.repair_request_id) {
        const owned = await prisma.repairRequest.findFirst({
          where: { id: input.repair_request_id, user_id: request.userId },
        });
        if (!owned) throw badRequest("repair_request_id not found or not yours");
        link = await prisma.repairRequestVendor.upsert({
          where: {
            repair_request_id_vendor_id: {
              repair_request_id: input.repair_request_id,
              vendor_id: vendor.id,
            },
          },
          update: { search_rank: i + 1 },
          create: {
            repair_request_id: input.repair_request_id,
            vendor_id: vendor.id,
            search_rank: i + 1,
          },
        });
      }
      vendors.push(serializeVendor(vendor, link));
    }

    if (input.repair_request_id && vendors.length > 0) {
      const req = await prisma.repairRequest.findUnique({ where: { id: input.repair_request_id } });
      if (req && req.status === "structured") {
        await transitionRequest(req.id, request.userId, "vendors_found", "system");
      }
      await audit({
        user_id: request.userId, repair_request_id: input.repair_request_id, actor: "system",
        action: "vendor_search", entity_type: "vendor",
        after: { provider: provider.name, count: vendors.length, category: input.category },
      });
    }

    return {
      provider: provider.name,
      disclaimer:
        provider.name === "mock"
          ? "Demo data. These are fictional vendors for testing."
          : `Results provided via the official ${provider.name} API. Ratings and details belong to the data provider.`,
      vendors,
    };
  });

  /** Mark vendors as selected for outreach on a request. */
  app.post<{ Params: { id: string } }>("/repair-requests/:id/select-vendors", async (request) => {
    const body = SelectVendorsSchema.parse(request.body);
    const owned = await prisma.repairRequest.findFirst({
      where: { id: request.params.id, user_id: request.userId },
    });
    if (!owned) throw notFound("Repair request not found");

    await prisma.repairRequestVendor.updateMany({
      where: { repair_request_id: owned.id },
      data: { selected_for_outreach: false },
    });
    const updated = await prisma.repairRequestVendor.updateMany({
      where: { repair_request_id: owned.id, vendor_id: { in: body.vendor_ids } },
      data: { selected_for_outreach: true },
    });
    return { ok: true, selected: updated.count };
  });

  /** Admin CSV import with dedupe (by name+phone or name+city). */
  app.post("/vendors/import-csv", async (request) => {
    const { csv } = CsvImportSchema.parse(request.body);
    const rows = parseCsv(csv);
    if (rows.length === 0) throw badRequest("CSV must have a header row and at least one data row");

    let imported = 0;
    let skipped = 0;
    for (const raw of rows) {
      const parsed = VendorRowSchema.safeParse({
        name: raw.name,
        category: raw.category || "general_handyman",
        phone: raw.phone || null,
        email: raw.email || null,
        website: raw.website || null,
        address: raw.address || null,
        city: raw.city || null,
        state: raw.state || null,
        zip: raw.zip || null,
        rating: raw.rating ? Number(raw.rating) : null,
        review_count: raw.review_count ? Number(raw.review_count) : null,
        consent_status: (raw.consent_status as "unknown" | "opted_in" | "opted_out") || "unknown",
        source: "csv",
      });
      if (!parsed.success) { skipped++; continue; }
      const v = parsed.data;

      const dupe = await prisma.vendor.findFirst({
        where: {
          name: v.name,
          OR: [
            ...(v.phone ? [{ phone: v.phone }] : []),
            ...(v.city ? [{ city: v.city }] : []),
          ],
        },
      });
      if (dupe) { skipped++; continue; }

      await prisma.vendor.create({
        data: {
          ...v,
          source: "csv",
          source_id: `csv-${v.name.toLowerCase().replace(/\W+/g, "-")}-${v.zip ?? v.city ?? imported}`,
        },
      });
      imported++;
    }
    await audit({
      user_id: request.userId, actor: "admin", action: "import_csv",
      entity_type: "vendor", after: { imported, skipped },
    });
    return { ok: true, imported, skipped };
  });

  /**
   * Consent status updates (e.g. vendor opted in via the web endpoint, or
   * replied STOP). Every change is consent-logged via AuditLog.
   */
  app.patch<{ Params: { id: string } }>("/vendors/:id/consent-status", async (request) => {
    const body = VendorConsentUpdateSchema.parse(request.body);
    const vendor = await prisma.vendor.findUnique({ where: { id: request.params.id } });
    if (!vendor) throw notFound("Vendor not found");

    const updated = await prisma.vendor.update({
      where: { id: vendor.id },
      data: { consent_status: body.consent_status },
    });
    await audit({
      user_id: request.userId, actor: "admin", action: "update_consent_status",
      entity_type: "vendor", entity_id: vendor.id,
      before: { consent_status: vendor.consent_status },
      after: { consent_status: body.consent_status },
    });
    return serializeVendor(updated);
  });
}

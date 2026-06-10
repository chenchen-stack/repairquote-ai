import {
  searchMockVendors,
  type VendorSearchInput,
  type ConsentStatus,
  type VendorSource,
} from "@repairquote/shared";
import { env } from "../../env";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../lib/errors";

/**
 * Vendor data connectors.
 *
 * COMPLIANCE: only official APIs (Google Places API New, Yelp Fusion),
 * user-imported CSV data, or mock data. No scraping of any website.
 * API keys live in backend env vars only and are never sent to the client.
 * We persist only the minimal fields needed to display results.
 */
export interface VendorSearchResult {
  source: VendorSource;
  source_id: string;
  name: string;
  category: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  review_count: number | null;
  distance_miles: number | null;
  consent_status: ConsentStatus;
}

export interface VendorProvider {
  readonly name: string;
  searchVendors(input: VendorSearchInput): Promise<VendorSearchResult[]>;
}

// ---------------------------------------------------------------------------
// Mock provider — default, fully offline
// ---------------------------------------------------------------------------
export class MockVendorProvider implements VendorProvider {
  readonly name = "mock";

  async searchVendors(input: VendorSearchInput): Promise<VendorSearchResult[]> {
    return searchMockVendors({
      category: input.category,
      city: input.city,
      state: input.state,
      latitude: input.latitude,
      longitude: input.longitude,
      radius_miles: input.radius_miles,
    }).map((v) => ({
      source: "mock" as const,
      source_id: v.source_id,
      name: v.name,
      category: v.category,
      phone: v.phone,
      email: v.email,
      website: v.website,
      address: v.address,
      city: v.city,
      state: v.state,
      zip: v.zip,
      latitude: v.latitude,
      longitude: v.longitude,
      rating: v.rating,
      review_count: v.review_count,
      distance_miles: v.distance_miles,
      consent_status: v.consent_status,
    }));
  }
}

// ---------------------------------------------------------------------------
// Google Places (New) provider — official API, backend-only key
// https://developers.google.com/maps/documentation/places/web-service/text-search
// ---------------------------------------------------------------------------
export class GooglePlacesProvider implements VendorProvider {
  readonly name = "google_places";

  async searchVendors(input: VendorSearchInput): Promise<VendorSearchResult[]> {
    if (!env.GOOGLE_PLACES_API_KEY) {
      throw new HttpError(503, "Google Places provider selected but GOOGLE_PLACES_API_KEY is not configured");
    }
    const query = `${input.search_terms[0] ?? input.category} in ${input.city}, ${input.state}`;
    let res: Response;
    try {
      res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": env.GOOGLE_PLACES_API_KEY,
          // Field mask keeps the response (and what we store) minimal.
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.nationalPhoneNumber,places.websiteUri",
        },
        body: JSON.stringify({
          textQuery: query,
          maxResultCount: 15,
          ...(input.latitude != null && input.longitude != null
            ? {
                locationBias: {
                  circle: {
                    center: { latitude: input.latitude, longitude: input.longitude },
                    radius: Math.min(input.radius_miles * 1609.34, 50000),
                  },
                },
              }
            : {}),
        }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new HttpError(502, "Google Places request failed (network/timeout)");
    }
    if (res.status === 429) throw new HttpError(429, "Google Places quota exceeded. Try again later.");
    if (!res.ok) throw new HttpError(502, `Google Places returned ${res.status}`);

    let data: { places?: Array<Record<string, any>> }; // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      data = (await res.json()) as typeof data;
    } catch {
      throw new HttpError(502, "Google Places returned an invalid response");
    }

    return (data.places ?? []).map((p, i) => ({
      source: "google_places" as const,
      source_id: String(p.id ?? `gp-${i}`),
      name: String(p.displayName?.text ?? "Unknown business"),
      category: input.category,
      phone: p.nationalPhoneNumber ?? null,
      email: null, // Google Places does not return emails
      website: p.websiteUri ?? null,
      address: p.formattedAddress ?? null,
      city: input.city,
      state: input.state,
      zip: input.zip ?? null,
      latitude: p.location?.latitude ?? null,
      longitude: p.location?.longitude ?? null,
      rating: typeof p.rating === "number" ? p.rating : null,
      review_count: typeof p.userRatingCount === "number" ? p.userRatingCount : null,
      distance_miles: null,
      consent_status: "unknown" as const, // never assume consent for cold outreach
    }));
  }
}

// ---------------------------------------------------------------------------
// Yelp Fusion provider — official API, backend-only key
// https://docs.developer.yelp.com/reference/v3_business_search
// ---------------------------------------------------------------------------
export class YelpFusionProvider implements VendorProvider {
  readonly name = "yelp";

  async searchVendors(input: VendorSearchInput): Promise<VendorSearchResult[]> {
    if (!env.YELP_API_KEY) {
      throw new HttpError(503, "Yelp provider selected but YELP_API_KEY is not configured");
    }
    const params = new URLSearchParams({
      term: input.search_terms[0] ?? input.category,
      location: `${input.city}, ${input.state}`,
      limit: "15",
      radius: String(Math.min(Math.round(input.radius_miles * 1609.34), 40000)),
    });
    let res: Response;
    try {
      res = await fetch(`https://api.yelp.com/v3/businesses/search?${params}`, {
        headers: { Authorization: `Bearer ${env.YELP_API_KEY}` },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new HttpError(502, "Yelp Fusion request failed (network/timeout)");
    }
    if (res.status === 429) throw new HttpError(429, "Yelp Fusion rate limit exceeded. Try again later.");
    if (!res.ok) throw new HttpError(502, `Yelp Fusion returned ${res.status}`);

    let data: { businesses?: Array<Record<string, any>> }; // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      data = (await res.json()) as typeof data;
    } catch {
      throw new HttpError(502, "Yelp Fusion returned an invalid response");
    }

    return (data.businesses ?? []).map((b, i) => ({
      source: "yelp" as const,
      source_id: String(b.id ?? `yelp-${i}`),
      name: String(b.name ?? "Unknown business"),
      category: input.category,
      phone: b.phone || null,
      email: null,
      website: b.url ?? null,
      address: b.location?.address1 ?? null,
      city: b.location?.city ?? input.city,
      state: b.location?.state ?? input.state,
      zip: b.location?.zip_code ?? null,
      latitude: b.coordinates?.latitude ?? null,
      longitude: b.coordinates?.longitude ?? null,
      rating: typeof b.rating === "number" ? b.rating : null,
      review_count: typeof b.review_count === "number" ? b.review_count : null,
      distance_miles: typeof b.distance === "number" ? Math.round((b.distance / 1609.34) * 10) / 10 : null,
      consent_status: "unknown" as const,
    }));
  }
}

// ---------------------------------------------------------------------------
// CSV provider — searches vendors previously imported by the admin
// ---------------------------------------------------------------------------
export class CSVVendorProvider implements VendorProvider {
  readonly name = "csv";

  async searchVendors(input: VendorSearchInput): Promise<VendorSearchResult[]> {
    const rows = await prisma.vendor.findMany({
      where: {
        source: "csv",
        category: input.category,
        ...(input.city ? { city: { contains: input.city } } : {}),
      },
      take: 25,
    });
    return rows.map((v) => ({
      source: "csv" as const,
      source_id: v.source_id ?? v.id,
      name: v.name,
      category: v.category,
      phone: v.phone,
      email: v.email,
      website: v.website,
      address: v.address,
      city: v.city,
      state: v.state,
      zip: v.zip,
      latitude: v.latitude,
      longitude: v.longitude,
      rating: v.rating,
      review_count: v.review_count,
      distance_miles: v.distance_miles,
      consent_status: v.consent_status as ConsentStatus,
    }));
  }
}

export function getVendorProvider(): VendorProvider {
  switch (env.VENDOR_PROVIDER) {
    case "google":
      return new GooglePlacesProvider();
    case "yelp":
      return new YelpFusionProvider();
    case "csv":
      return new CSVVendorProvider();
    default:
      return new MockVendorProvider();
  }
}

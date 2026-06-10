/**
 * Mock vendor dataset for fully-offline demo mode.
 * All businesses, phone numbers, emails and websites are FICTIONAL.
 * Covers Austin, San Francisco, Los Angeles, New York, Seattle with
 * plumbing / electrical / handyman / appliance (plus a few hvac/locksmith).
 */
import type { ConsentStatus } from "./constants";

export interface MockVendor {
  source_id: string;
  name: string;
  category: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: string;
  city: string;
  state: string;
  zip: string;
  latitude: number;
  longitude: number;
  rating: number;
  review_count: number;
  consent_status: ConsentStatus;
}

export const MOCK_VENDORS: MockVendor[] = [
  // ----- Austin, TX -----
  { source_id: "mock-atx-plumb-1", name: "Hill Country Plumbing Co.", category: "plumbing", phone: "+15125550101", email: "office@hillcountryplumb.example.com", website: "https://hillcountryplumb.example.com", address: "2204 S Lamar Blvd", city: "Austin", state: "TX", zip: "78704", latitude: 30.2486, longitude: -97.7811, rating: 4.8, review_count: 312, consent_status: "opted_in" },
  { source_id: "mock-atx-plumb-2", name: "Barton Springs Drain & Pipe", category: "plumbing", phone: "+15125550102", email: null, website: "https://bartondrain.example.com", address: "1500 Barton Springs Rd", city: "Austin", state: "TX", zip: "78704", latitude: 30.2629, longitude: -97.7634, rating: 4.5, review_count: 187, consent_status: "unknown" },
  { source_id: "mock-atx-elec-1", name: "Capitol City Electric", category: "electrical", phone: "+15125550103", email: "hello@capcityelectric.example.com", website: "https://capcityelectric.example.com", address: "901 E 6th St", city: "Austin", state: "TX", zip: "78702", latitude: 30.2649, longitude: -97.7305, rating: 4.7, review_count: 254, consent_status: "opted_in" },
  { source_id: "mock-atx-handy-1", name: "Mueller Handyman Services", category: "general_handyman", phone: "+15125550104", email: "jobs@muellerhandy.example.com", website: null, address: "4550 Mueller Blvd", city: "Austin", state: "TX", zip: "78723", latitude: 30.2997, longitude: -97.7053, rating: 4.6, review_count: 98, consent_status: "unknown" },
  { source_id: "mock-atx-appl-1", name: "Lone Star Appliance Repair", category: "appliance", phone: "+15125550105", email: "service@lonestarappliance.example.com", website: "https://lonestarappliance.example.com", address: "8200 N Lamar Blvd", city: "Austin", state: "TX", zip: "78753", latitude: 30.3514, longitude: -97.7044, rating: 4.4, review_count: 143, consent_status: "unknown" },
  { source_id: "mock-atx-hvac-1", name: "Violet Crown HVAC", category: "hvac", phone: "+15125550106", email: null, website: "https://violetcrownhvac.example.com", address: "6800 Burnet Rd", city: "Austin", state: "TX", zip: "78757", latitude: 30.3429, longitude: -97.7407, rating: 4.9, review_count: 421, consent_status: "opted_in" },

  // ----- San Francisco, CA -----
  { source_id: "mock-sf-plumb-1", name: "Golden Gate Plumbing & Rooter", category: "plumbing", phone: "+14155550201", email: "dispatch@ggplumbing.example.com", website: "https://ggplumbing.example.com", address: "2200 Mission St", city: "San Francisco", state: "CA", zip: "94110", latitude: 37.7614, longitude: -122.4194, rating: 4.6, review_count: 389, consent_status: "unknown" },
  { source_id: "mock-sf-elec-1", name: "Fog City Electricians", category: "electrical", phone: "+14155550202", email: null, website: "https://fogcityelectric.example.com", address: "601 Geary St", city: "San Francisco", state: "CA", zip: "94102", latitude: 37.7866, longitude: -122.4135, rating: 4.5, review_count: 167, consent_status: "unknown" },
  { source_id: "mock-sf-handy-1", name: "Sunset District Handyman", category: "general_handyman", phone: "+14155550203", email: "book@sunsethandy.example.com", website: null, address: "1900 Irving St", city: "San Francisco", state: "CA", zip: "94122", latitude: 37.7637, longitude: -122.4784, rating: 4.7, review_count: 76, consent_status: "opted_in" },
  { source_id: "mock-sf-appl-1", name: "Bay Appliance Pros", category: "appliance", phone: "+14155550204", email: "support@bayappliance.example.com", website: "https://bayappliance.example.com", address: "3300 Cesar Chavez St", city: "San Francisco", state: "CA", zip: "94110", latitude: 37.7481, longitude: -122.4147, rating: 4.3, review_count: 211, consent_status: "unknown" },

  // ----- Los Angeles, CA -----
  { source_id: "mock-la-plumb-1", name: "Silver Lake Plumbing Works", category: "plumbing", phone: "+12135550301", email: "office@silverlakeplumb.example.com", website: "https://silverlakeplumb.example.com", address: "2800 Sunset Blvd", city: "Los Angeles", state: "CA", zip: "90026", latitude: 34.0772, longitude: -118.2606, rating: 4.5, review_count: 298, consent_status: "unknown" },
  { source_id: "mock-la-elec-1", name: "Westside Electric LA", category: "electrical", phone: "+13105550302", email: null, website: "https://westsideelectric.example.com", address: "11600 Santa Monica Blvd", city: "Los Angeles", state: "CA", zip: "90025", latitude: 34.0479, longitude: -118.4563, rating: 4.8, review_count: 502, consent_status: "opted_in" },
  { source_id: "mock-la-handy-1", name: "Echo Park Fix-It Crew", category: "general_handyman", phone: "+12135550303", email: "hello@epfixit.example.com", website: null, address: "1500 Echo Park Ave", city: "Los Angeles", state: "CA", zip: "90026", latitude: 34.0782, longitude: -118.2606, rating: 4.4, review_count: 87, consent_status: "unknown" },
  { source_id: "mock-la-appl-1", name: "Pacific Appliance Service", category: "appliance", phone: "+13105550304", email: "service@pacificappliance.example.com", website: "https://pacificappliance.example.com", address: "4000 W Pico Blvd", city: "Los Angeles", state: "CA", zip: "90019", latitude: 34.0480, longitude: -118.3326, rating: 4.2, review_count: 164, consent_status: "opted_out" },
  { source_id: "mock-la-lock-1", name: "Angel City Locksmith", category: "locksmith", phone: "+12135550305", email: null, website: "https://angelcitylock.example.com", address: "700 S Spring St", city: "Los Angeles", state: "CA", zip: "90014", latitude: 34.0443, longitude: -118.2510, rating: 4.6, review_count: 233, consent_status: "unknown" },

  // ----- New York, NY -----
  { source_id: "mock-ny-plumb-1", name: "Five Boroughs Plumbing", category: "plumbing", phone: "+12125550401", email: "dispatch@fiveboroplumb.example.com", website: "https://fiveboroplumb.example.com", address: "250 W 39th St", city: "New York", state: "NY", zip: "10018", latitude: 40.7537, longitude: -73.9899, rating: 4.4, review_count: 612, consent_status: "unknown" },
  { source_id: "mock-ny-elec-1", name: "Empire State Electrical", category: "electrical", phone: "+12125550402", email: "info@empireelectrical.example.com", website: "https://empireelectrical.example.com", address: "145 E 23rd St", city: "New York", state: "NY", zip: "10010", latitude: 40.7390, longitude: -73.9844, rating: 4.6, review_count: 348, consent_status: "opted_in" },
  { source_id: "mock-ny-handy-1", name: "Brooklyn Heights Handyman", category: "general_handyman", phone: "+17185550403", email: null, website: null, address: "120 Montague St", city: "New York", state: "NY", zip: "11201", latitude: 40.6946, longitude: -73.9940, rating: 4.7, review_count: 129, consent_status: "unknown" },
  { source_id: "mock-ny-appl-1", name: "Gotham Appliance Repair", category: "appliance", phone: "+12125550404", email: "service@gothamappliance.example.com", website: "https://gothamappliance.example.com", address: "880 3rd Ave", city: "New York", state: "NY", zip: "10022", latitude: 40.7563, longitude: -73.9690, rating: 4.3, review_count: 277, consent_status: "unknown" },

  // ----- Seattle, WA -----
  { source_id: "mock-sea-plumb-1", name: "Puget Sound Plumbing", category: "plumbing", phone: "+12065550501", email: "office@pugetplumb.example.com", website: "https://pugetplumb.example.com", address: "4500 Stone Way N", city: "Seattle", state: "WA", zip: "98103", latitude: 47.6615, longitude: -122.3421, rating: 4.7, review_count: 356, consent_status: "opted_in" },
  { source_id: "mock-sea-elec-1", name: "Rainier Electric Co.", category: "electrical", phone: "+12065550502", email: null, website: "https://rainierelectric.example.com", address: "2200 Rainier Ave S", city: "Seattle", state: "WA", zip: "98144", latitude: 47.5841, longitude: -122.3035, rating: 4.5, review_count: 198, consent_status: "unknown" },
  { source_id: "mock-sea-handy-1", name: "Ballard Home Repair", category: "general_handyman", phone: "+12065550503", email: "book@ballardrepair.example.com", website: null, address: "5300 Ballard Ave NW", city: "Seattle", state: "WA", zip: "98107", latitude: 47.6663, longitude: -122.3837, rating: 4.6, review_count: 112, consent_status: "unknown" },
  { source_id: "mock-sea-appl-1", name: "Emerald City Appliance", category: "appliance", phone: "+12065550504", email: "help@emeraldappliance.example.com", website: "https://emeraldappliance.example.com", address: "8800 Aurora Ave N", city: "Seattle", state: "WA", zip: "98103", latitude: 47.6921, longitude: -122.3447, rating: 4.4, review_count: 189, consent_status: "unknown" },
  { source_id: "mock-sea-hvac-1", name: "Cascade Heating & Cooling", category: "hvac", phone: "+12065550505", email: null, website: "https://cascadehvac.example.com", address: "1200 S Jackson St", city: "Seattle", state: "WA", zip: "98144", latitude: 47.5990, longitude: -122.3160, rating: 4.8, review_count: 264, consent_status: "unknown" },
];

const CATEGORY_FALLBACK: Record<string, string[]> = {
  plumbing: ["plumbing"],
  electrical: ["electrical"],
  appliance: ["appliance"],
  hvac: ["hvac", "general_handyman"],
  locksmith: ["locksmith", "general_handyman"],
  drywall_paint: ["general_handyman"],
  cleaning_turnover: ["general_handyman"],
  general_handyman: ["general_handyman"],
  other: ["general_handyman"],
};

function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface MockSearchParams {
  category: string;
  city: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
  radius_miles?: number;
}

export function searchMockVendors(params: MockSearchParams): Array<MockVendor & { distance_miles: number }> {
  const wanted = CATEGORY_FALLBACK[params.category] ?? ["general_handyman"];
  const cityLower = params.city.trim().toLowerCase();

  let pool = MOCK_VENDORS.filter((v) => wanted.includes(v.category));
  const inCity = pool.filter(
    (v) => v.city.toLowerCase() === cityLower || v.state.toLowerCase() === params.state.toLowerCase()
  );
  // If the user's city isn't in our mock dataset, still return vendors so the
  // demo flow always works (clearly labelled source=mock in the UI).
  if (inCity.length > 0) pool = inCity;

  return pool
    .map((v) => {
      const distance =
        params.latitude != null && params.longitude != null
          ? haversineMiles(params.latitude, params.longitude, v.latitude, v.longitude)
          : v.city.toLowerCase() === cityLower
            ? Math.round((2 + (v.source_id.length % 9)) * 10) / 10
            : Math.round((8 + (v.source_id.length % 15)) * 10) / 10;
      return { ...v, distance_miles: Math.round(distance * 10) / 10 };
    })
    .sort((a, b) => b.rating - a.rating || a.distance_miles - b.distance_miles);
}

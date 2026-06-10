export const REPAIR_CATEGORIES = [
  "plumbing",
  "electrical",
  "appliance",
  "hvac",
  "locksmith",
  "drywall_paint",
  "cleaning_turnover",
  "general_handyman",
  "other",
] as const;
export type RepairCategory = (typeof REPAIR_CATEGORIES)[number];

export const REPAIR_CATEGORY_LABELS: Record<RepairCategory, string> = {
  plumbing: "Plumbing",
  electrical: "Electrical",
  appliance: "Appliance",
  hvac: "HVAC",
  locksmith: "Locksmith",
  drywall_paint: "Drywall / Paint",
  cleaning_turnover: "Cleaning / Turnover",
  general_handyman: "General Handyman",
  other: "Other",
};

export const URGENCY_LEVELS = ["low", "medium", "high", "emergency"] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const URGENCY_LABELS: Record<UrgencyLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  emergency: "Emergency",
};

export const PROPERTY_TYPES = [
  "single_family",
  "condo",
  "apartment",
  "rental",
  "other",
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  single_family: "Single Family",
  condo: "Condo",
  apartment: "Apartment",
  rental: "Rental",
  other: "Other",
};

export const CONTACT_PREFERENCES = ["email", "phone", "sms"] as const;
export type ContactPreference = (typeof CONTACT_PREFERENCES)[number];

export const REQUEST_STATUSES = [
  "draft",
  "submitted",
  "structured",
  "vendors_found",
  "outreach_drafted",
  "outreach_in_progress",
  "replies_received",
  "quotes_ranked",
  "vendor_selected",
  "closed",
  "cancelled",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  structured: "AI Structured",
  vendors_found: "Vendors Found",
  outreach_drafted: "Drafts Generated",
  outreach_in_progress: "Outreach In Progress",
  replies_received: "Replies Received",
  quotes_ranked: "Quotes Ranked",
  vendor_selected: "Vendor Selected",
  closed: "Closed",
  cancelled: "Cancelled",
};

/**
 * Legal state transitions for a repair request. Any transition not listed
 * here is rejected by the backend state machine.
 */
export const REQUEST_STATUS_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  draft: ["submitted", "cancelled"],
  submitted: ["structured", "cancelled"],
  structured: ["vendors_found", "structured", "cancelled"],
  vendors_found: ["outreach_drafted", "vendors_found", "cancelled"],
  outreach_drafted: ["outreach_in_progress", "replies_received", "outreach_drafted", "cancelled"],
  outreach_in_progress: ["replies_received", "outreach_in_progress", "cancelled"],
  replies_received: ["quotes_ranked", "replies_received", "cancelled"],
  quotes_ranked: ["vendor_selected", "quotes_ranked", "replies_received", "cancelled"],
  vendor_selected: ["closed", "quotes_ranked", "cancelled"],
  closed: [],
  cancelled: [],
};

export const VENDOR_SOURCES = ["mock", "csv", "google_places", "yelp"] as const;
export type VendorSource = (typeof VENDOR_SOURCES)[number];

export const CONSENT_STATUSES = ["unknown", "opted_in", "opted_out"] as const;
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export const OUTREACH_CHANNELS = ["phone_script", "email_draft", "sms_draft"] as const;
export type OutreachChannel = (typeof OUTREACH_CHANNELS)[number];

export const OUTREACH_STATUSES = [
  "draft",
  "manually_sent",
  "live_sent",
  "replied",
  "blocked",
] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export const OUTREACH_MODES = ["draft", "manual", "live"] as const;
export type OutreachMode = (typeof OUTREACH_MODES)[number];

export const QUOTE_STATUSES = ["candidate", "selected", "rejected", "saved"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

/** Quote ranking weights. Must sum to 1. */
export const SCORE_WEIGHTS = {
  price: 0.35,
  availability: 0.25,
  rating: 0.15,
  distance: 0.15,
  responseSpeed: 0.1,
} as const;

export const MAX_PHOTOS_PER_REQUEST = 5;

export const ESTIMATE_DISCLAIMER =
  "Quotes are estimates. Final price may vary after inspection.";

export const CATEGORY_TO_VENDOR_TYPE: Record<RepairCategory, string> = {
  plumbing: "Licensed plumber",
  electrical: "Licensed electrician",
  appliance: "Appliance repair technician",
  hvac: "HVAC technician",
  locksmith: "Locksmith",
  drywall_paint: "Drywall / painting contractor",
  cleaning_turnover: "Cleaning / turnover service",
  general_handyman: "General handyman",
  other: "General handyman",
};

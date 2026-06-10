import { z } from "zod";
import {
  REPAIR_CATEGORIES,
  URGENCY_LEVELS,
  PROPERTY_TYPES,
  CONTACT_PREFERENCES,
  CONSENT_STATUSES,
  OUTREACH_CHANNELS,
  VENDOR_SOURCES,
} from "./constants";

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
export const SignupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  full_name: z.string().min(1).max(120),
  phone: z.string().max(30).optional().nullable(),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const UpdateMeSchema = z.object({
  full_name: z.string().min(1).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
});

export const DeleteMeSchema = z.object({
  confirmation: z.literal("DELETE"),
});

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------
export const PropertyCreateSchema = z.object({
  property_name: z.string().min(1).max(120),
  address_line1: z.string().min(1).max(200),
  address_line2: z.string().max(200).optional().nullable(),
  city: z.string().min(1).max(100),
  state: z.string().min(2).max(2),
  zip: z.string().min(3).max(12),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  property_type: z.enum(PROPERTY_TYPES),
  notes: z.string().max(2000).optional().nullable(),
  access_instructions: z.string().max(2000).optional().nullable(),
  is_default: z.boolean().optional(),
});

export const PropertyUpdateSchema = PropertyCreateSchema.partial();

// ---------------------------------------------------------------------------
// Repair requests
// ---------------------------------------------------------------------------
export const RepairRequestCreateSchema = z.object({
  property_id: z.string().min(1),
  repair_category: z.enum(REPAIR_CATEGORIES),
  problem_description: z.string().min(10, "Please describe the issue (at least 10 characters)").max(4000),
  urgency: z.enum(URGENCY_LEVELS),
  preferred_time_windows: z.array(z.string().max(120)).max(10).default([]),
  flexible_schedule: z.boolean().default(false),
  budget_min: z.number().min(0).max(1_000_000).optional().nullable(),
  budget_max: z.number().min(0).max(1_000_000).optional().nullable(),
  contact_name: z.string().min(1).max(120),
  contact_email: z.string().email(),
  contact_phone: z.string().max(30).optional().nullable(),
  contact_preference: z.enum(CONTACT_PREFERENCES),
});

export const RepairRequestUpdateSchema = z.object({
  repair_category: z.enum(REPAIR_CATEGORIES).optional(),
  problem_description: z.string().min(10).max(4000).optional(),
  urgency: z.enum(URGENCY_LEVELS).optional(),
  preferred_time_windows: z.array(z.string().max(120)).max(10).optional(),
  flexible_schedule: z.boolean().optional(),
  budget_min: z.number().min(0).optional().nullable(),
  budget_max: z.number().min(0).optional().nullable(),
  status: z.string().optional(),
  ai_issue_summary: z.string().max(2000).optional(),
  ai_suggested_vendor_type: z.string().max(200).optional(),
});

// ---------------------------------------------------------------------------
// Vendors
// ---------------------------------------------------------------------------
export const VendorSearchSchema = z.object({
  repair_request_id: z.string().min(1).optional(),
  category: z.enum(REPAIR_CATEGORIES),
  search_terms: z.array(z.string().max(120)).max(10).default([]),
  city: z.string().min(1).max(100),
  state: z.string().min(2).max(2),
  zip: z.string().max(12).optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  radius_miles: z.number().min(1).max(100).default(25),
});

export const VendorConsentUpdateSchema = z.object({
  consent_status: z.enum(CONSENT_STATUSES),
});

export const CsvImportSchema = z.object({
  csv: z.string().min(1, "CSV content is required"),
});

export const SelectVendorsSchema = z.object({
  vendor_ids: z.array(z.string().min(1)).min(1).max(20),
});

// ---------------------------------------------------------------------------
// Outreach
// ---------------------------------------------------------------------------
export const OutreachCreateSchema = z.object({
  vendor_ids: z.array(z.string().min(1)).min(1).max(20),
  channel: z.enum(OUTREACH_CHANNELS).default("sms_draft"),
});

export const OutreachUpdateSchema = z.object({
  message_body: z.string().min(1).max(4000).optional(),
  channel: z.enum(OUTREACH_CHANNELS).optional(),
});

export const PasteReplySchema = z.object({
  raw_reply: z.string().min(1).max(8000),
  replied_at: z.string().datetime().optional(),
  notes: z.string().max(2000).optional().nullable(),
});

export const ManualParsedReplyPatchSchema = z.object({
  parsed_quote_min: z.number().min(0).optional().nullable(),
  parsed_quote_max: z.number().min(0).optional().nullable(),
  parsed_quote_amount: z.number().min(0).optional().nullable(),
  parsed_availability: z.string().max(500).optional().nullable(),
  parsed_conditions: z.string().max(1000).optional().nullable(),
  parsed_needs_more_info: z.boolean().optional(),
  parsed_declined: z.boolean().optional(),
});

// ---------------------------------------------------------------------------
// AI output schemas. ALL LLM output is validated against these. On failure
// we fall back to deterministic parsers — the app must never crash on a
// malformed AI response.
// ---------------------------------------------------------------------------
export const StructureOutputSchema = z.object({
  issue_summary: z.string().min(1).max(2000),
  normalized_category: z.enum(REPAIR_CATEGORIES),
  suggested_vendor_type: z.string().min(1).max(200),
  search_terms: z.array(z.string().max(120)).min(1).max(8),
  missing_details: z.array(z.string().max(300)).max(10),
  risk_flags: z.array(z.string().max(300)).max(10),
  urgency_reason: z.string().max(500),
  customer_safe_summary: z.string().min(1).max(1000),
});
export type StructureOutput = z.infer<typeof StructureOutputSchema>;

export const OutreachDraftOutputSchema = z.object({
  channel: z.enum(OUTREACH_CHANNELS),
  subject: z.string().max(200).optional().nullable(),
  body: z.string().min(1).max(2000),
  safety_notes: z.array(z.string().max(300)).max(5).default([]),
});
export type OutreachDraftOutput = z.infer<typeof OutreachDraftOutputSchema>;

export const ParsedReplySchema = z.object({
  quote_min: z.number().min(0).nullable(),
  quote_max: z.number().min(0).nullable(),
  quote_amount: z.number().min(0).nullable(),
  availability: z.string().max(500).nullable(),
  conditions: z.string().max(1000).nullable(),
  needs_more_info: z.boolean(),
  declined: z.boolean(),
  confidence_score: z.number().min(0).max(1),
  explanation: z.string().max(1000),
});
export type ParsedReply = z.infer<typeof ParsedReplySchema>;

export const RankedOptionSchema = z.object({
  vendor_id: z.string(),
  outreach_message_id: z.string().nullable(),
  quote_min: z.number().nullable(),
  quote_max: z.number().nullable(),
  quote_amount: z.number().nullable(),
  availability: z.string().nullable(),
  conditions: z.string().nullable(),
  score: z.number().min(0).max(1),
  recommendation_reason: z.string().max(500),
  risk_note: z.string().max(500).nullable(),
});
export type RankedOption = z.infer<typeof RankedOptionSchema>;

export const RankOutputSchema = z.object({
  ranked_options: z.array(RankedOptionSchema),
  top3: z.array(RankedOptionSchema).max(3),
});
export type RankOutput = z.infer<typeof RankOutputSchema>;

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------
export const VendorRowSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  zip: z.string().optional().nullable(),
  rating: z.number().min(0).max(5).optional().nullable(),
  review_count: z.number().min(0).optional().nullable(),
  consent_status: z.enum(CONSENT_STATUSES).default("unknown"),
  source: z.enum(VENDOR_SOURCES).default("csv"),
});

export type SignupInput = z.infer<typeof SignupSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type PropertyCreateInput = z.infer<typeof PropertyCreateSchema>;
export type PropertyUpdateInput = z.infer<typeof PropertyUpdateSchema>;
export type RepairRequestCreateInput = z.infer<typeof RepairRequestCreateSchema>;
export type RepairRequestUpdateInput = z.infer<typeof RepairRequestUpdateSchema>;
export type VendorSearchInput = z.infer<typeof VendorSearchSchema>;
export type OutreachCreateInput = z.infer<typeof OutreachCreateSchema>;
export type PasteReplyInput = z.infer<typeof PasteReplySchema>;

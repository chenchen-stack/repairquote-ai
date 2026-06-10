import type {
  RepairCategory,
  UrgencyLevel,
  PropertyType,
  ContactPreference,
  RequestStatus,
  VendorSource,
  ConsentStatus,
  OutreachChannel,
  OutreachStatus,
  QuoteStatus,
} from "./constants";

export interface UserDTO {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: UserDTO;
}

export interface PropertyDTO {
  id: string;
  user_id: string;
  property_name: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  zip: string;
  latitude: number | null;
  longitude: number | null;
  property_type: PropertyType;
  notes: string | null;
  access_instructions: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface RepairPhotoDTO {
  id: string;
  repair_request_id: string;
  file_url: string;
  file_name: string;
  mime_type: string;
  created_at: string;
}

export interface RepairRequestDTO {
  id: string;
  user_id: string;
  property_id: string;
  repair_category: RepairCategory;
  problem_description: string;
  urgency: UrgencyLevel;
  preferred_time_windows: string[];
  flexible_schedule: boolean;
  budget_min: number | null;
  budget_max: number | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  contact_preference: ContactPreference;
  status: RequestStatus;
  ai_issue_summary: string | null;
  ai_suggested_vendor_type: string | null;
  ai_search_terms: string[];
  ai_missing_details: string[];
  ai_risk_flags: string[];
  created_at: string;
  updated_at: string;
  property?: PropertyDTO;
  photos?: RepairPhotoDTO[];
}

export interface VendorDTO {
  id: string;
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
  source: VendorSource;
  source_id: string | null;
  distance_miles: number | null;
  consent_status: ConsentStatus;
  selected_for_outreach?: boolean;
  search_rank?: number;
}

export interface OutreachMessageDTO {
  id: string;
  repair_request_id: string;
  vendor_id: string;
  channel: OutreachChannel;
  message_body: string;
  subject: string | null;
  status: OutreachStatus;
  raw_reply: string | null;
  parsed_quote_min: number | null;
  parsed_quote_max: number | null;
  parsed_quote_amount: number | null;
  parsed_availability: string | null;
  parsed_conditions: string | null;
  parsed_needs_more_info: boolean;
  parsed_declined: boolean;
  confidence_score: number | null;
  sent_at: string | null;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
  vendor?: VendorDTO;
}

export interface QuoteOptionDTO {
  id: string;
  repair_request_id: string;
  vendor_id: string;
  outreach_message_id: string | null;
  quote_min: number | null;
  quote_max: number | null;
  quote_amount: number | null;
  availability: string | null;
  conditions: string | null;
  score: number;
  recommendation_reason: string;
  risk_note: string | null;
  status: QuoteStatus;
  created_at: string;
  vendor?: VendorDTO;
}

export interface AuditLogDTO {
  id: string;
  user_id: string | null;
  repair_request_id: string | null;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before_json: string | null;
  after_json: string | null;
  created_at: string;
}

export interface TimelineEvent {
  status: RequestStatus;
  label: string;
  at: string | null;
  done: boolean;
}

export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
}

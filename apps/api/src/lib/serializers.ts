import { parseJsonArray } from "./json";

/* eslint-disable @typescript-eslint/no-explicit-any */

export function serializeUser(u: any) {
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    phone: u.phone,
    created_at: u.created_at?.toISOString?.() ?? u.created_at,
  };
}

export function serializeProperty(p: any) {
  return {
    ...p,
    created_at: p.created_at?.toISOString?.() ?? p.created_at,
    updated_at: p.updated_at?.toISOString?.() ?? p.updated_at,
    user: undefined,
  };
}

export function serializeRepairRequest(r: any) {
  return {
    id: r.id,
    user_id: r.user_id,
    property_id: r.property_id,
    repair_category: r.repair_category,
    problem_description: r.problem_description,
    urgency: r.urgency,
    preferred_time_windows: parseJsonArray(r.preferred_time_windows),
    flexible_schedule: r.flexible_schedule,
    budget_min: r.budget_min,
    budget_max: r.budget_max,
    contact_name: r.contact_name,
    contact_email: r.contact_email,
    contact_phone: r.contact_phone,
    contact_preference: r.contact_preference,
    status: r.status,
    ai_issue_summary: r.ai_issue_summary,
    ai_suggested_vendor_type: r.ai_suggested_vendor_type,
    ai_search_terms: parseJsonArray(r.ai_search_terms_json),
    ai_missing_details: parseJsonArray(r.ai_missing_details_json),
    ai_risk_flags: parseJsonArray(r.ai_risk_flags_json),
    created_at: r.created_at?.toISOString?.() ?? r.created_at,
    updated_at: r.updated_at?.toISOString?.() ?? r.updated_at,
    property: r.property ? serializeProperty(r.property) : undefined,
    photos: r.photos?.map(serializePhoto),
  };
}

export function serializePhoto(p: any) {
  return {
    id: p.id,
    repair_request_id: p.repair_request_id,
    file_url: p.file_url,
    file_name: p.file_name,
    mime_type: p.mime_type,
    created_at: p.created_at?.toISOString?.() ?? p.created_at,
  };
}

export function serializeVendor(v: any, link?: any) {
  return {
    id: v.id,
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
    source: v.source,
    source_id: v.source_id,
    distance_miles: v.distance_miles,
    consent_status: v.consent_status,
    selected_for_outreach: link?.selected_for_outreach,
    search_rank: link?.search_rank,
  };
}

export function serializeOutreach(o: any) {
  return {
    id: o.id,
    repair_request_id: o.repair_request_id,
    vendor_id: o.vendor_id,
    channel: o.channel,
    subject: o.subject,
    message_body: o.message_body,
    status: o.status,
    raw_reply: o.raw_reply,
    parsed_quote_min: o.parsed_quote_min,
    parsed_quote_max: o.parsed_quote_max,
    parsed_quote_amount: o.parsed_quote_amount,
    parsed_availability: o.parsed_availability,
    parsed_conditions: o.parsed_conditions,
    parsed_needs_more_info: o.parsed_needs_more_info,
    parsed_declined: o.parsed_declined,
    confidence_score: o.confidence_score,
    sent_at: o.sent_at?.toISOString?.() ?? o.sent_at,
    replied_at: o.replied_at?.toISOString?.() ?? o.replied_at,
    created_at: o.created_at?.toISOString?.() ?? o.created_at,
    updated_at: o.updated_at?.toISOString?.() ?? o.updated_at,
    vendor: o.vendor ? serializeVendor(o.vendor) : undefined,
  };
}

export function serializeQuote(q: any) {
  return {
    id: q.id,
    repair_request_id: q.repair_request_id,
    vendor_id: q.vendor_id,
    outreach_message_id: q.outreach_message_id,
    quote_min: q.quote_min,
    quote_max: q.quote_max,
    quote_amount: q.quote_amount,
    availability: q.availability,
    conditions: q.conditions,
    score: q.score,
    recommendation_reason: q.recommendation_reason,
    risk_note: q.risk_note,
    status: q.status,
    created_at: q.created_at?.toISOString?.() ?? q.created_at,
    vendor: q.vendor ? serializeVendor(q.vendor) : undefined,
  };
}

export function serializeAudit(a: any) {
  return {
    id: a.id,
    user_id: a.user_id,
    repair_request_id: a.repair_request_id,
    actor: a.actor,
    action: a.action,
    entity_type: a.entity_type,
    entity_id: a.entity_id,
    before_json: a.before_json,
    after_json: a.after_json,
    created_at: a.created_at?.toISOString?.() ?? a.created_at,
  };
}

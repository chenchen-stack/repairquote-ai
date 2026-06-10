import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  AuthResponse, ChatResponseDTO, UserDTO, PropertyDTO, RepairRequestDTO, RepairPhotoDTO,
  OutreachMessageDTO, QuoteOptionDTO, AuditLogDTO, StructureOutput,
  PropertyCreateInput, PropertyUpdateInput, RepairRequestCreateInput,
  RepairRequestUpdateInput, VendorSearchInput, PasteReplyInput, OutreachChannel,
} from "@repairquote/shared";
import type { ApiClient, PhotoUpload, VendorSearchResponse } from "./types";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";
const TOKEN_KEY = "repairquote_token";

// SecureStore has no web implementation; fall back to AsyncStorage (localStorage).
const isWeb = Platform.OS === "web";

export async function getStoredToken(): Promise<string | null> {
  if (isWeb) return AsyncStorage.getItem(TOKEN_KEY);
  return SecureStore.getItemAsync(TOKEN_KEY);
}
export async function setStoredToken(token: string | null): Promise<void> {
  if (isWeb) {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
    return;
  }
  if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
  else await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export class ApiRequestError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await getStoredToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        // Fastify rejects empty JSON bodies, so only set the content type
        // when we actually send one.
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiRequestError(0, "Network error. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(res.status, (data as { message?: string }).message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export class RealApiClient implements ApiClient {
  readonly mode = "real" as const;

  async signup(input: { email: string; password: string; full_name: string; phone?: string | null }) {
    const res = await request<AuthResponse>("/auth/signup", { method: "POST", body: input });
    await setStoredToken(res.token);
    return res;
  }
  async login(input: { email: string; password: string }) {
    const res = await request<AuthResponse>("/auth/login", { method: "POST", body: input });
    await setStoredToken(res.token);
    return res;
  }
  async logout() {
    await request("/auth/logout", { method: "POST" }).catch(() => {});
    await setStoredToken(null);
  }
  forgotPassword(email: string) {
    return request<{ message: string }>("/auth/forgot-password", { method: "POST", body: { email } });
  }
  me() { return request<UserDTO>("/me"); }
  updateMe(input: { full_name?: string; phone?: string | null }) {
    return request<UserDTO>("/me", { method: "PATCH", body: input });
  }
  async deleteMe() {
    await request("/me", { method: "DELETE", body: { confirmation: "DELETE" } });
    await setStoredToken(null);
  }
  exportData() { return request<unknown>("/me/export"); }

  listProperties() { return request<PropertyDTO[]>("/properties"); }
  createProperty(input: PropertyCreateInput) { return request<PropertyDTO>("/properties", { method: "POST", body: input }); }
  getProperty(id: string) { return request<PropertyDTO>(`/properties/${id}`); }
  updateProperty(id: string, input: PropertyUpdateInput) { return request<PropertyDTO>(`/properties/${id}`, { method: "PATCH", body: input }); }
  async deleteProperty(id: string) { await request(`/properties/${id}`, { method: "DELETE" }); }

  listRequests(filters?: { property_id?: string; category?: string; status?: string }) {
    const params = new URLSearchParams();
    if (filters?.property_id) params.set("property_id", filters.property_id);
    if (filters?.category) params.set("category", filters.category);
    if (filters?.status) params.set("status", filters.status);
    const qs = params.toString();
    return request<RepairRequestDTO[]>(`/repair-requests${qs ? `?${qs}` : ""}`);
  }
  createRequest(input: RepairRequestCreateInput) { return request<RepairRequestDTO>("/repair-requests", { method: "POST", body: input }); }
  getRequest(id: string) { return request<RepairRequestDTO>(`/repair-requests/${id}`); }
  updateRequest(id: string, input: RepairRequestUpdateInput) { return request<RepairRequestDTO>(`/repair-requests/${id}`, { method: "PATCH", body: input }); }
  async deleteRequest(id: string) { await request(`/repair-requests/${id}`, { method: "DELETE" }); }

  async uploadPhoto(requestId: string, photo: PhotoUpload): Promise<RepairPhotoDTO> {
    const token = await getStoredToken();
    const form = new FormData();
    // React Native FormData file entry
    form.append("file", { uri: photo.uri, name: photo.name, type: photo.mimeType } as unknown as Blob);
    const res = await fetch(`${API_URL}/repair-requests/${requestId}/photos`, {
      method: "POST",
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiRequestError(res.status, (data as { message?: string }).message ?? "Upload failed");
    return data as RepairPhotoDTO;
  }
  async deletePhoto(photoId: string) { await request(`/photos/${photoId}`, { method: "DELETE" }); }

  aiStructure(requestId: string) {
    return request<{ ai_output: StructureOutput } & RepairRequestDTO>(`/repair-requests/${requestId}/ai/structure`, { method: "POST" });
  }
  aiGenerateOutreach(requestId: string, vendorIds: string[], channel: OutreachChannel) {
    return request<{ drafts: OutreachMessageDTO[] }>(`/repair-requests/${requestId}/ai/generate-outreach`, {
      method: "POST", body: { vendor_ids: vendorIds, channel },
    });
  }
  aiParseReply(outreachId: string) {
    return request<{ outreach: OutreachMessageDTO }>(`/outreach/${outreachId}/ai/parse-reply`, { method: "POST" });
  }
  aiRankQuotes(requestId: string) {
    return request<{ quotes: QuoteOptionDTO[]; top3: QuoteOptionDTO[] }>(`/repair-requests/${requestId}/ai/rank-quotes`, { method: "POST" });
  }

  searchVendors(input: VendorSearchInput) {
    return request<VendorSearchResponse>("/vendors/search", { method: "POST", body: input });
  }
  async selectVendors(requestId: string, vendorIds: string[]) {
    await request(`/repair-requests/${requestId}/select-vendors`, { method: "POST", body: { vendor_ids: vendorIds } });
  }

  listOutreach(requestId: string) { return request<OutreachMessageDTO[]>(`/repair-requests/${requestId}/outreach`); }
  updateOutreach(id: string, patch: { message_body?: string; channel?: OutreachChannel }) {
    return request<OutreachMessageDTO>(`/outreach/${id}`, { method: "PATCH", body: patch });
  }
  markSent(id: string) { return request<OutreachMessageDTO>(`/outreach/${id}/mark-sent`, { method: "POST" }); }
  pasteReply(id: string, input: PasteReplyInput) {
    return request<OutreachMessageDTO>(`/outreach/${id}/paste-reply`, { method: "POST", body: input });
  }
  patchParsed(id: string, patch: Record<string, unknown>) {
    return request<OutreachMessageDTO>(`/outreach/${id}/parsed`, { method: "PATCH", body: patch });
  }

  listQuotes(requestId: string) { return request<QuoteOptionDTO[]>(`/repair-requests/${requestId}/quotes`); }
  selectQuote(quoteId: string) { return request<QuoteOptionDTO>(`/quotes/${quoteId}/select`, { method: "POST" }); }

  listAudit(requestId: string) { return request<AuditLogDTO[]>(`/repair-requests/${requestId}/audit`); }

  chat(message: string, repairRequestId?: string | null) {
    return request<ChatResponseDTO>("/chat", {
      method: "POST",
      body: { message, repair_request_id: repairRequestId ?? null },
    });
  }
}

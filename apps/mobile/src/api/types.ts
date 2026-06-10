import type {
  AuthResponse,
  ChatResponseDTO,
  UserDTO,
  PropertyDTO,
  RepairRequestDTO,
  RepairPhotoDTO,
  VendorDTO,
  OutreachMessageDTO,
  QuoteOptionDTO,
  AuditLogDTO,
  StructureOutput,
  PropertyCreateInput,
  PropertyUpdateInput,
  RepairRequestCreateInput,
  RepairRequestUpdateInput,
  VendorSearchInput,
  PasteReplyInput,
  OutreachChannel,
} from "@repairquote/shared";

export interface VendorSearchResponse {
  provider: string;
  disclaimer: string;
  vendors: VendorDTO[];
}

export interface PhotoUpload {
  uri: string;
  name: string;
  mimeType: string;
}

/**
 * Single API surface implemented twice:
 *  - RealApiClient: talks to apps/api over HTTP
 *  - MockApiClient: fully offline, in-memory (EXPO_PUBLIC_API_MODE=mock)
 */
export interface ApiClient {
  readonly mode: "real" | "mock";

  signup(input: { email: string; password: string; full_name: string; phone?: string | null }): Promise<AuthResponse>;
  login(input: { email: string; password: string }): Promise<AuthResponse>;
  logout(): Promise<void>;
  forgotPassword(email: string): Promise<{ message: string }>;
  me(): Promise<UserDTO>;
  updateMe(input: { full_name?: string; phone?: string | null }): Promise<UserDTO>;
  deleteMe(): Promise<void>;
  exportData(): Promise<unknown>;

  listProperties(): Promise<PropertyDTO[]>;
  createProperty(input: PropertyCreateInput): Promise<PropertyDTO>;
  getProperty(id: string): Promise<PropertyDTO>;
  updateProperty(id: string, input: PropertyUpdateInput): Promise<PropertyDTO>;
  deleteProperty(id: string): Promise<void>;

  listRequests(filters?: { property_id?: string; category?: string; status?: string }): Promise<RepairRequestDTO[]>;
  createRequest(input: RepairRequestCreateInput): Promise<RepairRequestDTO>;
  getRequest(id: string): Promise<RepairRequestDTO>;
  updateRequest(id: string, input: RepairRequestUpdateInput): Promise<RepairRequestDTO>;
  deleteRequest(id: string): Promise<void>;

  uploadPhoto(requestId: string, photo: PhotoUpload): Promise<RepairPhotoDTO>;
  deletePhoto(photoId: string): Promise<void>;

  aiStructure(requestId: string): Promise<{ ai_output: StructureOutput } & RepairRequestDTO>;
  aiGenerateOutreach(requestId: string, vendorIds: string[], channel: OutreachChannel): Promise<{ drafts: OutreachMessageDTO[] }>;
  aiParseReply(outreachId: string): Promise<{ outreach: OutreachMessageDTO }>;
  aiRankQuotes(requestId: string): Promise<{ quotes: QuoteOptionDTO[]; top3: QuoteOptionDTO[] }>;

  searchVendors(input: VendorSearchInput): Promise<VendorSearchResponse>;
  selectVendors(requestId: string, vendorIds: string[]): Promise<void>;

  listOutreach(requestId: string): Promise<OutreachMessageDTO[]>;
  updateOutreach(id: string, patch: { message_body?: string; channel?: OutreachChannel }): Promise<OutreachMessageDTO>;
  markSent(id: string): Promise<OutreachMessageDTO>;
  pasteReply(id: string, input: PasteReplyInput): Promise<OutreachMessageDTO>;
  patchParsed(id: string, patch: Record<string, unknown>): Promise<OutreachMessageDTO>;

  listQuotes(requestId: string): Promise<QuoteOptionDTO[]>;
  selectQuote(quoteId: string): Promise<QuoteOptionDTO>;

  listAudit(requestId: string): Promise<AuditLogDTO[]>;

  /** Natural-language assistant: one message drives the whole pipeline. */
  chat(message: string, repairRequestId?: string | null): Promise<ChatResponseDTO>;
}

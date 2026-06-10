import { z } from "zod";
import {
  StructureOutputSchema,
  OutreachDraftOutputSchema,
  ParsedReplySchema,
  structureRepairRequest,
  generateOutreachDraft,
  parseVendorReply,
  type StructureInput,
  type OutreachInput,
  type StructureOutput,
  type OutreachDraftOutput,
  type ParsedReply,
} from "@repairquote/shared";
import { env } from "../../env";

/**
 * LLM provider abstraction.
 *
 * - MockLLMProvider: deterministic, no network. Used when OPENAI_API_KEY is
 *   missing, and as a fallback whenever real LLM output fails Zod validation.
 * - OpenAICompatibleProvider: DeepSeek / OpenAI / any compatible chat API.
 *
 * The app must NEVER crash because an LLM returned malformed JSON.
 */
export interface LLMProvider {
  readonly name: string;
  structureRequest(input: StructureInput): Promise<StructureOutput>;
  generateOutreach(input: OutreachInput): Promise<OutreachDraftOutput>;
  parseReply(rawReply: string): Promise<ParsedReply>;
}

export class MockLLMProvider implements LLMProvider {
  readonly name = "mock";

  async structureRequest(input: StructureInput): Promise<StructureOutput> {
    return structureRepairRequest(input);
  }
  async generateOutreach(input: OutreachInput): Promise<OutreachDraftOutput> {
    return generateOutreachDraft(input);
  }
  async parseReply(rawReply: string): Promise<ParsedReply> {
    return parseVendorReply(rawReply);
  }
}

interface ChatMessage {
  role: "system" | "user";
  content: string;
}

function llmDisplayName(): string {
  if (!env.OPENAI_API_KEY) return "mock";
  if (env.OPENAI_BASE_URL.includes("deepseek")) return "deepseek";
  return "openai-compatible";
}

function chatCompletionsUrl(): string {
  const base = env.OPENAI_BASE_URL.replace(/\/$/, "");
  return base.endsWith("/v1") ? `${base}/chat/completions` : `${base}/chat/completions`;
}

/** Coerce common LLM mistakes (string instead of array) before Zod validation. */
function coerceLlmPayload(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const o = { ...(raw as Record<string, unknown>) };

  const toStringArray = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.map(String);
    if (typeof v === "string" && v.trim()) {
      return v.split(/[,;|]/).map((s) => s.trim()).filter(Boolean);
    }
    return [];
  };

  if ("search_terms" in o) o.search_terms = toStringArray(o.search_terms);
  if ("missing_details" in o) o.missing_details = toStringArray(o.missing_details);
  if ("risk_flags" in o) o.risk_flags = toStringArray(o.risk_flags);
  if ("safety_notes" in o) o.safety_notes = toStringArray(o.safety_notes);

  return o;
}

async function chatJson<S extends z.ZodTypeAny>(
  messages: ChatMessage[],
  schema: S,
  label: string,
): Promise<z.output<S> | null> {
  if (!env.OPENAI_API_KEY) return null;

  const body: Record<string, unknown> = {
    model: env.OPENAI_MODEL,
    messages,
    temperature: 0.2,
    response_format: { type: "json_object" },
    max_tokens: 2048,
  };

  // DeepSeek V4: disable thinking for fast structured JSON extraction.
  if (env.OPENAI_BASE_URL.includes("deepseek")) {
    body.thinking = { type: "disabled" };
  }

  try {
    const res = await fetch(chatCompletionsUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`[llm] ${label} HTTP ${res.status}: ${errText.slice(0, 300)}`);
      return null;
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string; reasoning_content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      console.warn(`[llm] ${label} empty content from ${env.OPENAI_MODEL}`);
      return null;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(content);
    } catch {
      console.warn(`[llm] ${label} invalid JSON: ${content.slice(0, 200)}`);
      return null;
    }

    const coerced = coerceLlmPayload(parsedJson);
    const parsed = schema.safeParse(coerced);
    if (!parsed.success) {
      console.warn(`[llm] ${label} schema mismatch: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
      return null;
    }
    return parsed.data;
  } catch (err) {
    console.warn(`[llm] ${label} request failed:`, (err as Error).message);
    return null;
  }
}

export class OpenAICompatibleProvider implements LLMProvider {
  readonly name = llmDisplayName();
  private fallback = new MockLLMProvider();

  async structureRequest(input: StructureInput): Promise<StructureOutput> {
    const result = await chatJson(
      [
        {
          role: "system",
          content: [
            "You are a home repair intake assistant for US landlords and homeowners.",
            "problem_description may be in Chinese or English — read it carefully and summarize accurately in the same language as the user when possible.",
            "Output ONLY a valid JSON object with EXACTLY these keys and types:",
            '{ "issue_summary": string, "normalized_category": string, "suggested_vendor_type": string,',
            '"search_terms": string[], "missing_details": string[], "risk_flags": string[],',
            '"urgency_reason": string, "customer_safe_summary": string }',
            "normalized_category must be one of: plumbing, electrical, appliance, hvac, locksmith, drywall_paint, cleaning_turnover, general_handyman, other.",
            "search_terms MUST be a JSON array of 1-8 short strings (never a single comma-separated string).",
            "missing_details and risk_flags MUST be JSON arrays (use [] if none).",
            "Do not invent facts. If information is missing, list questions in missing_details.",
            "If urgency is emergency, include a risk flag advising the user to contact emergency services for active hazards.",
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({
            repair_category: input.repair_category,
            problem_description: input.problem_description,
            urgency: input.urgency,
            photo_count: input.photo_count,
            location: { city: input.city, state: input.state, zip: input.zip },
          }),
        },
      ],
      StructureOutputSchema,
      "structureRequest",
    );
    if (!result) console.warn("[llm] structureRequest falling back to mock");
    return result ?? this.fallback.structureRequest(input);
  }

  async generateOutreach(input: OutreachInput): Promise<OutreachDraftOutput> {
    const result = await chatJson(
      [
        {
          role: "system",
          content: [
            "You draft short, polite repair quote inquiries on behalf of a US homeowner/landlord.",
            'Output ONLY a JSON object: { "channel": string, "subject": string|null, "body": string, "safety_notes": string[] }',
            `channel must be exactly "${input.channel}".`,
            "safety_notes MUST be a JSON array (use [] if none).",
            "Rules: concise and natural; never promise to hire; never exaggerate; do NOT include a full street address — mention only city/state; ask for estimated quote range and earliest availability.",
          ].join(" "),
        },
        { role: "user", content: JSON.stringify(input) },
      ],
      OutreachDraftOutputSchema,
      "generateOutreach",
    );
    if (!result) console.warn("[llm] generateOutreach falling back to mock");
    return result ?? this.fallback.generateOutreach(input);
  }

  async parseReply(rawReply: string): Promise<ParsedReply> {
    const result = await chatJson(
      [
        {
          role: "system",
          content: [
            "You parse a contractor's reply to a repair quote inquiry.",
            'Output ONLY a JSON object: { "quote_min": number|null, "quote_max": number|null, "quote_amount": number|null,',
            '"availability": string|null, "conditions": string|null, "needs_more_info": boolean, "declined": boolean,',
            '"confidence_score": number, "explanation": string }',
            "Do not invent numbers not present in the text. If unsure, lower confidence_score.",
          ].join(" "),
        },
        { role: "user", content: rawReply },
      ],
      ParsedReplySchema,
      "parseReply",
    );
    if (!result) console.warn("[llm] parseReply falling back to mock");
    return result ?? this.fallback.parseReply(rawReply);
  }
}

let cached: LLMProvider | null = null;

export function getLLMProvider(): LLMProvider {
  if (!cached) {
    cached = env.OPENAI_API_KEY ? new OpenAICompatibleProvider() : new MockLLMProvider();
  }
  return cached;
}

export function getLLMProviderInfo() {
  const provider = getLLMProvider();
  return {
    provider: provider.name,
    model: env.OPENAI_MODEL,
    configured: !!env.OPENAI_API_KEY,
    base_url: env.OPENAI_BASE_URL,
  };
}

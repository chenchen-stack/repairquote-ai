/**
 * Natural-language understanding for the conversational assistant.
 *
 * Shared by the backend /chat orchestrator and the mobile MockApiClient so
 * the assistant behaves identically online and offline.
 */
import type { RepairCategory, UrgencyLevel } from "./constants";
import type {
  RepairRequestDTO,
  VendorDTO,
  OutreachMessageDTO,
  QuoteOptionDTO,
} from "./types";
import type { StructureOutput, ParsedReply } from "./schemas";

export type ChatIntent =
  | "help"
  | "status"
  | "rank"
  | "select"
  | "reply"
  | "new_request"
  | "clarify";

export interface ChatDataDTO {
  request?: RepairRequestDTO;
  structure?: StructureOutput;
  vendors?: VendorDTO[];
  drafts?: OutreachMessageDTO[];
  outreach?: OutreachMessageDTO;
  parsed?: ParsedReply;
  quotes?: QuoteOptionDTO[];
  top3?: QuoteOptionDTO[];
  quote?: QuoteOptionDTO;
  vendor_disclaimer?: string;
  /** Backend LLM provider used for this turn (e.g. deepseek, mock). */
  llm_provider?: string;
}

export interface ChatResponseDTO {
  intent: ChatIntent;
  repair_request_id: string | null;
  reply: string;
  data: ChatDataDTO;
}

export const HAS_CJK = /[\u4e00-\u9fff]/;

const CATEGORY_KEYWORDS: Array<{ pattern: RegExp; category: RepairCategory }> = [
  { pattern: /漏水|水管|马桶|水龙头|下水道|排水|热水器|水槽|淋浴|leak|pipe|faucet|toilet|drain|plumb|water heater|sink|shower/i, category: "plumbing" },
  { pattern: /插座|跳闸|电路|电线|灯不亮|灯坏|开关|断电|漏电|electric|outlet|breaker|wiring|spark|light (?:is |won'?t |not )/i, category: "electrical" },
  { pattern: /冰箱|洗衣机|烘干机|烤箱|洗碗机|微波炉|灶|电器|fridge|refrigerator|washer|dryer|oven|dishwasher|microwave|stove|appliance/i, category: "appliance" },
  { pattern: /空调|暖气|制冷|制热|供暖|通风|hvac|\ba\/?c\b|air ?condition|furnace|heating|heater|thermostat/i, category: "hvac" },
  { pattern: /门锁|锁坏|换锁|钥匙|门禁|locksmith|lock|deadbolt|key (?:stuck|broke|lost)/i, category: "locksmith" },
  { pattern: /墙面|墙洞|油漆|刷漆|石膏板|墙皮|天花板|drywall|paint|patch|ceiling/i, category: "drywall_paint" },
  { pattern: /清洁|保洁|打扫|退租|大扫除|clean|turnover|move.?out/i, category: "cleaning_turnover" },
];

export function detectCategory(text: string): RepairCategory {
  for (const { pattern, category } of CATEGORY_KEYWORDS) {
    if (pattern.test(text)) return category;
  }
  return "general_handyman";
}

export function detectUrgency(text: string): UrgencyLevel {
  if (/紧急|立刻|马上|着火|冒烟|燃气|煤气|大量漏水|淹|emergency|immediately|right now|gas leak|flood/i.test(text)) return "emergency";
  if (/尽快|今天|今晚|很急|比较急|挺急|asap|urgent|today|tonight/i.test(text)) return "high";
  if (/不急|不太急|有空再|方便的时候|随时|whenever|no rush|not urgent/i.test(text)) return "low";
  return "medium";
}

export function extractBudget(text: string): { min: number | null; max: number | null } {
  const range = text.match(/[$￥]?\s*(\d{2,6})\s*[-~到至]\s*[$￥]?\s*(\d{2,6})/);
  if (range) {
    const a = Number(range[1]);
    const b = Number(range[2]);
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }
  const single = text.match(/(?:预算|budget|under|不超过|以内)[^\d$￥]{0,8}[$￥]?\s*(\d{2,6})/i);
  if (single) return { min: null, max: Number(single[1]) };
  return { min: null, max: null };
}

export function detectChatIntent(
  message: string,
  active: { hasDrafts: boolean; vendorNames: string[] } | null
): ChatIntent {
  const text = message.trim();
  if (text.length < 2) return "clarify";

  if (/^(你好|您好|hi|hello|hey|帮助|help|你能做什么|你会什么|怎么用|功能|what can you do)(?![a-z0-9])/i.test(text) && text.length < 25) {
    return "help";
  }
  if (/进度|状态|怎么样了|到哪一?步|查询|status|progress|where (?:are|is)/i.test(text) && text.length < 30) {
    return "status";
  }
  if (/选择?\s*第?\s*(\d)|就选|就用|选他|select|choose|pick\s+(?:option\s+)?\d/i.test(text) && text.length < 30) {
    return "select";
  }
  if (/排名|排序|对比|比较(?![急赶])|推荐|哪家好|哪个好|最划算|rank|compare|best option|top ?3/i.test(text) && text.length < 40) {
    return "rank";
  }

  // Pasted vendor reply: only meaningful when the active request has drafts.
  if (active?.hasDrafts) {
    const mentionsVendor = active.vendorNames.some((n) => n && text.toLowerCase().includes(n.toLowerCase()));
    const replyMarker = /商家回复|师傅回复|对方回复|他们?(?:回复|说|报价?)|vendor (?:replied|said)|reply\s*[:：]|回复\s*[:：]/i.test(text);
    const hasMoney = /[$￥]\s?\d|(\d{2,5})\s?(?:dollars|bucks|usd|刀|美元|块)/i.test(text);
    const noCategoryWords = detectCategory(text) === "general_handyman" && !/修|坏|漏|repair|broken|fix/i.test(text);
    if (mentionsVendor || replyMarker || (hasMoney && noCategoryWords)) return "reply";
  }

  if (text.length < 5) return "clarify";
  return "new_request";
}

/** Strip leading "商家回复:" / "reply:" style markers from a pasted reply. */
export function cleanRawReply(text: string): string {
  return text.replace(/^\s*(?:商家回复|师傅回复|对方回复|回复|vendor reply|reply)\s*[:：]?\s*/i, "").trim() || text.trim();
}

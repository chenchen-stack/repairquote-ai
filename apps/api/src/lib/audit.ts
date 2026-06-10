import { prisma } from "./prisma";
import { toJson } from "./json";

export interface AuditInput {
  user_id?: string | null;
  repair_request_id?: string | null;
  actor: "user" | "system" | "admin" | "ai";
  action: string;
  entity_type: string;
  entity_id?: string | null;
  before?: unknown;
  after?: unknown;
}

/**
 * Append-only audit trail. Every state transition, AI action, consent change
 * and blocked outreach attempt is recorded here.
 */
export async function audit(input: AuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      user_id: input.user_id ?? null,
      repair_request_id: input.repair_request_id ?? null,
      actor: input.actor,
      action: input.action,
      entity_type: input.entity_type,
      entity_id: input.entity_id ?? null,
      before_json: input.before !== undefined ? toJson(input.before) : null,
      after_json: input.after !== undefined ? toJson(input.after) : null,
    },
  });
}

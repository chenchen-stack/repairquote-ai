import {
  REQUEST_STATUS_TRANSITIONS,
  REQUEST_STATUSES,
  type RequestStatus,
} from "@repairquote/shared";
import { prisma } from "../lib/prisma";
import { audit } from "../lib/audit";
import { conflict } from "../lib/errors";

export function isValidTransition(from: string, to: string): boolean {
  if (!REQUEST_STATUSES.includes(from as RequestStatus)) return false;
  if (!REQUEST_STATUSES.includes(to as RequestStatus)) return false;
  if (from === to) return true; // idempotent re-entry (e.g. re-run search)
  return REQUEST_STATUS_TRANSITIONS[from as RequestStatus].includes(to as RequestStatus);
}

/**
 * Transition a repair request to a new status, enforcing the legal state
 * machine and writing an audit log entry.
 */
export async function transitionRequest(
  requestId: string,
  userId: string | null,
  to: RequestStatus,
  actor: "user" | "system" | "admin" | "ai" = "system"
) {
  const request = await prisma.repairRequest.findUnique({ where: { id: requestId } });
  if (!request) throw conflict("Repair request not found for transition");
  if (!isValidTransition(request.status, to)) {
    throw conflict(`Illegal status transition: ${request.status} -> ${to}`);
  }
  if (request.status === to) return request;

  const updated = await prisma.repairRequest.update({
    where: { id: requestId },
    data: { status: to },
  });
  await audit({
    user_id: userId,
    repair_request_id: requestId,
    actor,
    action: "status_transition",
    entity_type: "repair_request",
    entity_id: requestId,
    before: { status: request.status },
    after: { status: to },
  });
  return updated;
}

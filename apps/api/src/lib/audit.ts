import crypto from "node:crypto";
import { env } from "../config/env.js";

export interface AuditInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipHash?: string | null;
  createdAt: string;
  prevHash: string | null;
}

/**
 * Compute a tamper-evident HMAC over the audit record including the previous
 * record's hash. Any retroactive edit breaks the chain from that point onward.
 */
export function computeAuditHash(input: AuditInput): string {
  const payload = JSON.stringify([
    input.prevHash ?? "",
    input.actorId ?? "",
    input.action,
    input.entityType,
    input.entityId ?? "",
    input.metadata ? JSON.stringify(input.metadata) : "",
    input.ipHash ?? "",
    input.createdAt,
  ]);
  return crypto.createHmac("sha256", env.AUDIT_HMAC_KEY).update(payload).digest("hex");
}

export function computeModerationHash(input: {
  prevAuditHash: string | null;
  reportId: string;
  moderatorId: string | null;
  action: string;
  status: string;
  notes: string;
  escalation: boolean;
  createdAt: string;
}): string {
  const payload = JSON.stringify([input]);
  return crypto.createHmac("sha256", env.AUDIT_HMAC_KEY).update(payload).digest("hex");
}

/** Verify an audit log chain is intact. Returns the index of the first break, or -1. */
export function verifyAuditChain(
  entries: { hash: string; prevHash: string | null; createdAt: Date }[],
): number {
  for (let i = 1; i < entries.length; i++) {
    if (entries[i]!.prevHash !== entries[i - 1]!.hash) return i;
  }
  return -1;
}

import { prisma } from "@auracare/database";
import { logger } from "./logger.js";
import { computeAuditHash } from "./audit.js";

interface AuditEvent {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipHash?: string | null;
}

/**
 * Append to the tamper-evident audit log. Each entry's hash includes the
 * previous entry's hash, so altering history invalidates the chain.
 *
 * Serialised with an advisory lock to prevent forked chains under concurrency.
 */
export async function recordAudit(event: AuditEvent): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(918273645)`;
      const last = await tx.auditLog.findFirst({
        orderBy: { createdAt: "desc" },
        select: { hash: true },
      });
      const createdAt = new Date();
      const prevHash = last?.hash ?? null;
      const hash = computeAuditHash({
        actorId: event.actorId ?? null,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId ?? null,
        metadata: event.metadata ?? null,
        ipHash: event.ipHash ?? null,
        createdAt: createdAt.toISOString(),
        prevHash,
      });
      await tx.auditLog.create({
        data: {
          actorId: event.actorId ?? null,
          action: event.action,
          entityType: event.entityType,
          entityId: event.entityId ?? null,
          metadata: (event.metadata ?? undefined) as import("@prisma/client").Prisma.InputJsonValue | undefined,
          ipHash: event.ipHash ?? null,
          prevHash,
          hash,
          createdAt,
        },
      });
    });
  } catch (error) {
    // Audit failures must never silently disappear
    logger.error({ err: error, event }, "Failed to write audit log entry");
  }
}

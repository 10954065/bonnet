import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { SessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { describeError, logger } from "@/lib/logger";
import { getClientIp } from "@/lib/security/request";

/**
 * Records an admin action for the activity log. Never throws: a logging
 * failure must not undo the change the admin just made.
 */
export async function logActivity(entry: {
  user: SessionUser;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string;
  metadata?: Prisma.InputJsonValue;
}): Promise<void> {
  try {
    await db.adminActivityLog.create({
      data: {
        userId: entry.user.id,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        summary: entry.summary?.slice(0, 500) ?? null,
        metadata: entry.metadata,
        ipAddress: await getClientIp(),
      },
    });
  } catch (error) {
    logger.warn("Activity log write failed", describeError(error));
  }
}

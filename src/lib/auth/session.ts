import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { isProduction } from "@/lib/env";
import { getClientIp, getUserAgent } from "@/lib/security/request";
import { generateToken, hashToken } from "@/lib/security/tokens";

/**
 * Database-backed sessions.
 * The browser holds an opaque random token in an httpOnly, SameSite=Lax
 * cookie; the database stores only its SHA-256 hash. Sessions can therefore be
 * revoked server-side at any time (logout, password change, deactivation).
 */

const SESSION_DAYS = 30;

export function sessionCookieName(): string {
  // __Host- prefix: cookie is bound to this exact host, HTTPS-only, path "/".
  return isProduction() ? "__Host-aura_session" : "aura_session";
}

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  emailVerified: boolean;
}

export async function createSession(userId: string): Promise<void> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const [ipAddress, userAgent] = await Promise.all([getClientIp(), getUserAgent()]);

  await db.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt, ipAddress, userAgent },
  });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });

  (await cookies()).set(sessionCookieName(), token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** The signed-in user for this request, or null. Deduplicated per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(sessionCookieName())?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      expiresAt: true,
      user: { select: { id: true, email: true, name: true, role: true, isActive: true, emailVerifiedAt: true } },
    },
  });
  if (!session || session.expiresAt.getTime() <= Date.now() || !session.user.isActive) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    emailVerified: session.user.emailVerifiedAt !== null,
  };
});

/** Ends the current session (server-side and cookie). */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(sessionCookieName())?.value;
  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(sessionCookieName());
}

/** Revokes every session for a user — used after a password change or reset. */
export async function revokeAllSessions(userId: string): Promise<void> {
  await db.session.deleteMany({ where: { userId } });
}

export function isStaff(user: Pick<SessionUser, "role"> | null): boolean {
  return user?.role === "ADMIN" || user?.role === "STAFF";
}

import "server-only";

import { redirect } from "next/navigation";

import { getSessionUser, isStaff, type SessionUser } from "./session";

/** Only same-site relative paths are accepted as post-login destinations (no open redirects). */
export function safeNextPath(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value.slice(0, 300);
}

/** For pages: the signed-in customer, or a redirect to sign in. */
export async function requireUser(next = "/account"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/account/login?next=${encodeURIComponent(safeNextPath(next))}`);
  return user;
}

/** For admin pages: staff or administrators only. */
export async function requireStaff(next = "/admin"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/admin/login?next=${encodeURIComponent(safeNextPath(next, "/admin"))}`);
  if (!isStaff(user)) redirect("/admin/login?error=forbidden");
  return user;
}

/** For administrator-only areas (store settings, team). */
export async function requireAdmin(next = "/admin"): Promise<SessionUser> {
  const user = await requireStaff(next);
  if (user.role !== "ADMIN") redirect("/admin?error=forbidden");
  return user;
}

export class AuthorizationError extends Error {
  constructor(message = "You are not allowed to do that.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/** For server actions: throws instead of redirecting so the action can return an error. */
export async function assertStaff(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || !isStaff(user)) throw new AuthorizationError();
  return user;
}

export async function assertAdmin(): Promise<SessionUser> {
  const user = await assertStaff();
  if (user.role !== "ADMIN") throw new AuthorizationError("Only administrators can do that.");
  return user;
}

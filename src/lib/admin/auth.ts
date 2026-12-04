import "server-only";

import { AuthorizationError, assertAdmin, assertStaff } from "@/lib/auth/guards";
import type { SessionUser } from "@/lib/auth/session";

import type { AdminFormState } from "./form";

export type StaffCheck = { ok: true; user: SessionUser } | { ok: false; state: AdminFormState };

async function check(assert: () => Promise<SessionUser>): Promise<StaffCheck> {
  try {
    return { ok: true, user: await assert() };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, state: { status: "error", message: error.message } };
    throw error;
  }
}

/** For admin server actions: the signed-in staff member, or a form error to return. */
export function staffForAction(): Promise<StaffCheck> {
  return check(assertStaff);
}

/** Administrator-only actions (store settings, discounts' money rules). */
export function adminForAction(): Promise<StaffCheck> {
  return check(assertAdmin);
}

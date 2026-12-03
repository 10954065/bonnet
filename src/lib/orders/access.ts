import "server-only";

import { cookies } from "next/headers";

import { getSessionUser, isStaff } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { orderAccessCookieName, tokenMatchesOrder } from "./service";

const orderNumberPattern = /^[A-Z]{2,5}-[A-Z0-9]{6,12}$/;

export function isValidOrderNumber(value: string): boolean {
  return orderNumberPattern.test(value);
}

/**
 * Loads an order only if the visitor may see it: the signed-in owner, staff,
 * or a guest holding the order's access token (cookie set at checkout, or the
 * order-lookup flow). Returns null otherwise — never reveals that it exists.
 */
export async function getAccessibleOrder(orderNumber: string) {
  if (!isValidOrderNumber(orderNumber)) return null;

  const order = await db.order.findUnique({
    where: { orderNumber },
    include: {
      items: { orderBy: { id: "asc" } },
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) return null;

  const user = await getSessionUser();
  if (user && (order.userId === user.id || isStaff(user))) return order;

  const token = (await cookies()).get(orderAccessCookieName(order.orderNumber))?.value;
  if (tokenMatchesOrder(token, order.accessTokenHash)) return order;
  return null;
}

export type AccessibleOrder = NonNullable<Awaited<ReturnType<typeof getAccessibleOrder>>>;

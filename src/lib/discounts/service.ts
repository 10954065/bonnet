import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { formatMoney, toPesewas } from "@/lib/money";
import { checkDiscountEligibility, type DiscountRule } from "@/lib/pricing";

export function normalizeDiscountCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

export type ResolvedDiscount =
  | { ok: true; id: string; rule: DiscountRule; description: string | null }
  | { ok: false; reason: string };

interface ResolveOptions {
  subtotalPesewas: number;
  /** Customer identity — when given, the per-customer limit is enforced. */
  customer?: { email: string; userId: string | null };
  client?: Prisma.TransactionClient;
}

/** Looks up a code and checks every rule except stock. Never trusts client-side state. */
export async function resolveDiscount(rawCode: string, options: ResolveOptions): Promise<ResolvedDiscount> {
  const code = normalizeDiscountCode(rawCode);
  if (!code || code.length > 40) return { ok: false, reason: "Enter a valid code." };

  const client = options.client ?? db;
  const discount = await client.discount.findUnique({ where: { code } });
  if (!discount) return { ok: false, reason: "We don't recognise that code." };

  let customerUses: number | undefined;
  if (options.customer && discount.maxUsesPerCustomer !== null) {
    customerUses = await client.discountUsage.count({
      where: {
        discountId: discount.id,
        OR: [
          { email: options.customer.email.toLowerCase() },
          ...(options.customer.userId ? [{ userId: options.customer.userId }] : []),
        ],
      },
    });
  }

  const minSubtotalPesewas = discount.minSubtotal === null ? null : toPesewas(discount.minSubtotal);
  const eligibility = checkDiscountEligibility(
    {
      isActive: discount.isActive,
      startsAt: discount.startsAt,
      expiresAt: discount.expiresAt,
      maxUses: discount.maxUses,
      usedCount: discount.usedCount,
      maxUsesPerCustomer: discount.maxUsesPerCustomer,
      minSubtotalPesewas,
    },
    {
      subtotalPesewas: options.subtotalPesewas,
      now: new Date(),
      customerUses,
      formatMinimum: (pesewas) => formatMoney(pesewas, { compact: true }),
    },
  );
  if (!eligibility.ok) return eligibility;

  return {
    ok: true,
    id: discount.id,
    description: discount.description,
    rule: {
      code: discount.code,
      type: discount.type,
      value: discount.type === "PERCENTAGE" ? Number(discount.value) : toPesewas(discount.value),
      minSubtotalPesewas,
    },
  };
}

import { NextResponse, type NextRequest } from "next/server";

import { cronSecret } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";
import { releaseExpiredReservations } from "@/lib/orders/service";
import { safeEqual } from "@/lib/security/tokens";

/**
 * Releases stock held by unpaid orders whose reservation expired.
 * Called by Vercel Cron (see vercel.json) with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = cronSecret();
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await releaseExpiredReservations();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    logger.error("Reservation release job failed", describeError(error));
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

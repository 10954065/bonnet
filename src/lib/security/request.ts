import "server-only";

import { headers } from "next/headers";

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for / x-real-ip). */
export async function getClientIp(): Promise<string> {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return list.get("x-real-ip")?.trim() || "unknown";
}

export async function getUserAgent(): Promise<string | null> {
  const list = await headers();
  return list.get("user-agent")?.slice(0, 255) ?? null;
}

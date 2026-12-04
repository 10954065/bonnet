import { ImageResponse } from "next/og";

import { IconArt } from "@/lib/pwa/icon-art";

/** PNG app icons for the web manifest and structured data. */
const ICONS: Record<string, { size: number; inset: number }> = {
  "icon-192.png": { size: 192, inset: 0.06 },
  "icon-512.png": { size: 512, inset: 0.06 },
  "maskable-512.png": { size: 512, inset: 0.2 },
};

export function generateStaticParams() {
  return Object.keys(ICONS).map((name) => ({ name }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const icon = ICONS[name];
  if (!icon) return new Response("Not found", { status: 404 });
  return new ImageResponse(<IconArt inset={icon.inset} size={icon.size} />, {
    width: icon.size,
    height: icon.size,
    headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}

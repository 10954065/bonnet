/**
 * Draws the favicon and brand files from the logo mark in src/lib/brand/logo.ts.
 *
 *   npm run brand:icons
 *
 * Writes:
 *   src/app/icon.svg                         browser-tab icon (sharp at any size)
 *   src/app/favicon.ico                      16, 32 and 48 px for older browsers and Windows
 *   public/brand/mandy-hand-made-mark.svg    the mark on a transparent background, for light surfaces
 *   public/brand/mandy-hand-made-icon.svg    the square night tile
 *   public/brand/mandy-hand-made-icon-1024.png  profile picture for Instagram, WhatsApp Business, etc.
 *
 * The app icons (/icons/*.png, /apple-icon) are drawn on request from the same mark.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { logoDataUri, logoSvg, type LogoOptions } from "../../src/lib/brand/logo";
import { packIco } from "../../src/lib/brand/ico";

const ROOT = path.resolve(__dirname, "../..");
const FAVICON_SIZES = [16, 32, 48];
const PROFILE_SIZE = 1024;

async function png(size: number, options: LogoOptions) {
  const image = new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG, not a page
    <img src={logoDataUri(options)} width={size} height={size} alt="" />,
    { width: size, height: size },
  );
  return new Uint8Array(await image.arrayBuffer());
}

async function write(relative: string, data: string | Uint8Array) {
  const file = path.join(ROOT, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
  console.info(`wrote ${relative}`);
}

async function main() {
  await write("src/app/icon.svg", logoSvg());
  const favicons = await Promise.all(FAVICON_SIZES.map(async (size) => ({ size, png: await png(size, { variant: "tile", rounded: true }) })));
  await write("src/app/favicon.ico", packIco(favicons));
  await write("public/brand/mandy-hand-made-mark.svg", logoSvg({ variant: "ink" }));
  await write("public/brand/mandy-hand-made-icon.svg", logoSvg({ variant: "tile", rounded: false }));
  await write("public/brand/mandy-hand-made-icon-1024.png", await png(PROFILE_SIZE, { variant: "tile", rounded: false, inset: 0.1 }));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

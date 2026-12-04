import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { brand } from "@/config/brand";
import { packIco, readIco } from "@/lib/brand/ico";
import { logoDataUri, logoSvg } from "@/lib/brand/logo";

const root = path.resolve(__dirname, "../..");
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];

describe("logo mark", () => {
  it("the committed favicon SVG matches the logo source (run npm run brand:icons after changing it)", () => {
    expect(readFileSync(path.join(root, "src/app/icon.svg"), "utf8")).toBe(logoSvg());
    expect(readFileSync(path.join(root, "public/brand/mandy-hand-made-mark.svg"), "utf8")).toBe(logoSvg({ variant: "ink" }));
  });

  it("draws the tile on the night colour and the ink mark without a background", () => {
    expect(logoSvg()).toContain(`fill="${brand.colors.night}"`);
    expect(logoSvg()).toContain('rx="14"');
    expect(logoSvg({ rounded: false })).toContain('rx="0"');
    expect(logoSvg({ variant: "ink" })).not.toContain("<rect");
  });

  it("is a self-contained SVG with no fonts or external files", () => {
    const svg = logoSvg();
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).not.toMatch(/<text|<image|href=|@import|url\((?!#satin\))/);
  });

  it("shrinks the mark toward the centre for maskable icons", () => {
    expect(logoSvg({ inset: 0.2 })).toContain('<g transform="translate(6.4 6.4) scale(0.8)">');
    expect(logoSvg()).not.toContain("scale(0.8)");
  });

  it("encodes as a data URI", () => {
    const uri = logoDataUri();
    expect(uri.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(Buffer.from(uri.split(",")[1], "base64").toString()).toBe(logoSvg());
  });
});

describe("favicon.ico", () => {
  it("holds 16, 32 and 48 px PNGs", () => {
    const images = readIco(readFileSync(path.join(root, "src/app/favicon.ico")));
    expect(images.map((image) => image.size)).toEqual([16, 32, 48]);
    for (const image of images) expect([...image.png.subarray(0, 4)]).toEqual(PNG_SIGNATURE);
  });

  it("packs and reads back images, storing 256 px as 0", () => {
    const small = Uint8Array.from([...PNG_SIGNATURE, 1, 2]);
    const large = Uint8Array.from([...PNG_SIGNATURE, 3]);
    const file = packIco([{ size: 16, png: small }, { size: 256, png: large }]);
    expect(file.readUInt8(6 + 16)).toBe(0);
    const images = readIco(file);
    expect(images.map((image) => image.size)).toEqual([16, 256]);
    expect([...images[0].png]).toEqual([...small]);
    expect([...images[1].png]).toEqual([...large]);
  });

  it("rejects empty and oversized icons", () => {
    expect(() => packIco([])).toThrow();
    expect(() => packIco([{ size: 300, png: new Uint8Array(4) }])).toThrow();
  });
});

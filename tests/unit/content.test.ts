import { describe, expect, it } from "vitest";

import { defaultContent } from "@/lib/content/defaults";
import { SECTION_KEYS, heroSchema, linkHref, sectionSchemas } from "@/lib/content/schemas";

describe("content schemas", () => {
  it("accepts every default section", () => {
    for (const key of SECTION_KEYS) {
      const result = sectionSchemas[key].safeParse(defaultContent[key]);
      expect(result.success, `section ${key}`).toBe(true);
    }
  });

  it("allows internal paths and https links only", () => {
    expect(linkHref.safeParse("/shop").success).toBe(true);
    expect(linkHref.safeParse("https://instagram.com/aura").success).toBe(true);
    expect(linkHref.safeParse("javascript:alert(1)").success).toBe(false);
    expect(linkHref.safeParse("//evil.example").success).toBe(false);
    expect(linkHref.safeParse("http://insecure.example").success).toBe(false);
  });

  it("rejects a hero without headline lines", () => {
    const result = heroSchema.safeParse({ ...defaultContent.hero, headlineLines: [] });
    expect(result.success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { buildListQuery, parseListParams } from "@/lib/catalog/params";

describe("parseListParams", () => {
  it("parses valid filters", () => {
    expect(
      parseListParams({ q: " bonnet ", sort: "price-asc", min: "50", max: "300", color: ["Black", "Champagne"], instock: "1", page: "2" }),
    ).toEqual({ q: "bonnet", sort: "price-asc", minPrice: 50, maxPrice: 300, colors: ["Black", "Champagne"], inStockOnly: true, page: 2 });
  });

  it("drops unknown sort values and malformed numbers", () => {
    const parsed = parseListParams({ sort: "drop table", min: "abc", page: "-4" });
    expect(parsed.sort).toBeUndefined();
    expect(parsed.minPrice).toBeUndefined();
    expect(parsed.page).toBe(1);
  });

  it("swaps an inverted price range and clamps extremes", () => {
    const parsed = parseListParams({ min: "500", max: "100" });
    expect(parsed).toMatchObject({ minPrice: 100, maxPrice: 500 });
    expect(parseListParams({ max: "99999999" }).maxPrice).toBe(100000);
  });

  it("accepts comma separated colours and de-duplicates", () => {
    expect(parseListParams({ color: "Black,Black,Ivory" }).colors).toEqual(["Black", "Ivory"]);
  });
});

describe("buildListQuery", () => {
  it("round-trips and omits defaults", () => {
    const query = buildListQuery({ sort: "featured", colors: ["Black"], page: 1, inStockOnly: true });
    expect(query).toBe("?color=Black&instock=1");
    expect(buildListQuery({})).toBe("");
  });
});

import { expect, test } from "@playwright/test";

test("the homepage loads with navigation and the personalise feature", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Mandy Hand Made/);
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.locator('a[href="/personalise"]').first()).toBeAttached();
  const structuredData = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(structuredData.some((entry) => entry.includes('"Organization"'))).toBe(true);
});

test("no page scrolls sideways on a phone", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Phone layout only");
  for (const path of ["/", "/shop", "/personalise", "/cart", "/checkout"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} overflows`).toBeLessThanOrEqual(0);
  }
});

test("a Home button leads back to the homepage", async ({ page, isMobile }) => {
  await page.goto("/shop");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  const home = isMobile ? page.getByRole("dialog").getByRole("link", { name: "Home", exact: true }) : page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Home" });
  await home.click();
  await expect(page).toHaveURL(/\/$/);
});

test("the store sells bonnets only", async ({ page, request }) => {
  await page.goto("/shop");
  await expect(page.locator('main a[href^="/products/"]').first()).toBeVisible();
  const slugs =await page.locator('main a[href^="/products/"]').evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href") ?? ""))]);
  expect(slugs.length).toBeGreaterThan(0);
  for (const slug of slugs) expect(slug, `${slug} is not a bonnet`).toMatch(/bonnet/);
  await expect(page.locator("body")).not.toContainText(/scrunchie|pillowcase|hair claw|sleep mask|hair accessories/i);
  // Old accessory links show "not found" and tell search engines not to index them.
  for (const path of ["/shop/category/scrunchies", "/shop/category/silk-pillowcases", "/collections/hair-accessories", "/products/satin-scrunchie-trio"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toMatch(/<title>[^<]*not found/i);
    expect(html, path).toContain('<meta name="robots" content="noindex"/>');
  }
});

test("a product can be added to the bag from its page", async ({ page }) => {
  await page.goto("/shop");
  const href = await page.locator('a[href^="/products/"]').first().getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);
  await expect(page).toHaveURL(/\/products\//);
  await page.getByRole("button", { name: /add to bag/i }).first().click();
  await expect(page.getByTestId("cart-count").first()).toHaveText("1");
});

test("guests can keep a wishlist without an account", async ({ page }) => {
  await page.goto("/shop");
  await page.getByRole("button", { name: /save .* to wishlist/i }).first().click();
  await page.goto("/wishlist");
  await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
});

test("admin pages require signing in", async ({ page }) => {
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("search engines and installers get what they need", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("Disallow: /checkout");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/personalise");
  expect(sitemap).not.toContain("/admin");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  expect((await request.get("/icons/icon-512.png")).headers()["content-type"]).toBe("image/png");
});

test("the logo is the browser tab and home screen icon", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", /\/icon\.svg/);
  await expect(page.locator('link[rel="icon"][href*="favicon.ico"]')).toHaveCount(1);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  const svg = await request.get("/icon.svg");
  expect(svg.headers()["content-type"]).toContain("image/svg+xml");
  expect(await svg.text()).toContain("<title>Mandy Hand Made</title>");
  expect((await request.get("/favicon.ico")).ok()).toBe(true);
});

test("the installed app shows a friendly page when offline", async ({ page, context }) => {
  await page.goto("/");
  // The service worker registers after load and caches the offline page on install.
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker?.getRegistration();
    return Boolean(registration?.active);
  });
  await context.setOffline(true);
  try {
    await page.goto("/shop").catch(() => undefined);
    await expect(page.getByRole("heading", { name: /offline/i })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

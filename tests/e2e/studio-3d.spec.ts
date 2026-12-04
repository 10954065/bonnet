import { readFileSync } from "node:fs";

import { expect, test, type Browser, type Page } from "@playwright/test";

import { E2E_ADMIN_FILE, E2E_MODEL_FILE } from "./paths";

/**
 * The 3D customisation studio. The viewer mirrors what it has actually drawn
 * (model source, zones, applied colour, opening size, camera angles) into
 * data-* attributes, so these tests check the rendered scene — not just the UI.
 */

const viewer = (page: Page) => page.getByTestId("bonnet-viewer");
const pick = (page: Page, name: string, value: string) => page.locator(`label:has(input[name="${name}"][value="${value}"])`).click();
const amount = (text: string) => Number(text.replace(/[^\d.]/g, ""));
const attr = async (page: Page, name: string) => (await viewer(page).getAttribute(`data-${name}`)) ?? "";

async function openStudio(page: Page, query: string) {
  await page.goto(`/personalise?${query}`);
  await expect(viewer(page)).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
}

async function signInAsAdmin(browser: Browser) {
  const { email, password } = JSON.parse(readFileSync(E2E_ADMIN_FILE, "utf8")) as { email: string; password: string };
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/admin/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/admin(?!\/login)/);
  return { context, page };
}

test("each bonnet loads its own construction", async ({ page }) => {
  await openStudio(page, "product=personalised-name-bonnet");
  await expect(viewer(page)).toHaveAttribute("data-source", "reference");
  await expect(viewer(page)).toHaveAttribute("data-construction", "BANDED");
  await expect(viewer(page)).toHaveAttribute("data-zones", "outer,lining,band,stitching");
  await expect(page.getByTestId("model-notice")).toHaveText(/reference model/i);

  await openStudio(page, "product=luxury-satin-bonnet");
  await expect(viewer(page)).toHaveAttribute("data-construction", "RUFFLE_EDGE");
  await expect(viewer(page)).toHaveAttribute("data-zones", "outer,lining,elastic,ruffle,stitching");
});

test("camera presets, zoom, rotate and reset", async ({ page }) => {
  await openStudio(page, "product=personalised-name-bonnet");
  const views: [string, string, (value: number) => boolean][] = [
    ["Side view", "azimuth-deg", (value) => Math.abs(value - 90) < 6],
    ["Back view", "azimuth-deg", (value) => Math.abs(Math.abs(value) - 180) < 6],
    ["Top view", "elevation-deg", (value) => value > 60],
    ["Inside view", "elevation-deg", (value) => value < -45],
    ["Front view", "azimuth-deg", (value) => Math.abs(value) < 6],
  ];
  for (const [button, key, check] of views) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect.poll(async () => check(Number(await attr(page, key))), { message: button }).toBe(true);
  }
  const before = Number(await attr(page, "distance"));
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(async () => Number(await attr(page, "distance"))).toBeLessThan(before - 0.1);
  await page.getByRole("button", { name: "Zoom out" }).click();
  await page.getByRole("button", { name: "Zoom out" }).click();
  await expect.poll(async () => Number(await attr(page, "distance"))).toBeGreaterThan(before);
  await page.getByRole("button", { name: "Reset view" }).click();
  await expect.poll(async () => Number(await attr(page, "azimuth-deg"))).toBe(24);
});

test("drag turns and scroll zooms the bonnet (mouse)", async ({ page, isMobile }) => {
  test.skip(isMobile, "Touch is covered by the next test.");
  await openStudio(page, "product=personalised-name-bonnet");
  const box = (await page.getByTestId("bonnet-canvas").boundingBox())!;
  const start = Number(await attr(page, "azimuth-deg") || 24);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 220, box.y + box.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs(Number(await attr(page, "azimuth-deg")) - start)).toBeGreaterThan(20);
  const distance = Number(await attr(page, "distance"));
  await page.mouse.wheel(0, 600);
  await expect.poll(async () => Number(await attr(page, "distance"))).not.toBe(distance);
});

test("one finger turns and two fingers pinch-zoom (touch)", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium", "Touch emulation needs the Chromium phone project.");
  await openStudio(page, "product=personalised-name-bonnet");
  const box = (await page.getByTestId("bonnet-canvas").boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number; id: number }[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  const start = Number(await attr(page, "azimuth-deg") || 24);
  await touch("touchStart", [{ x: cx, y: cy, id: 1 }]);
  for (let step = 1; step <= 12; step += 1) await touch("touchMove", [{ x: cx + step * 12, y: cy, id: 1 }]);
  await touch("touchEnd", []);
  await expect.poll(async () => Math.abs(Number(await attr(page, "azimuth-deg")) - start)).toBeGreaterThan(20);

  const distance = Number(await attr(page, "distance"));
  await touch("touchStart", [{ x: cx - 20, y: cy, id: 1 }, { x: cx + 20, y: cy, id: 2 }]);
  for (let step = 1; step <= 10; step += 1) await touch("touchMove", [{ x: cx - 20 - step * 8, y: cy, id: 1 }, { x: cx + 20 + step * 8, y: cy, id: 2 }]);
  await touch("touchEnd", []);
  await expect.poll(async () => Number(await attr(page, "distance"))).toBeLessThan(distance - 0.1);
  await expect(page.getByTestId("studio-sticky-bar")).toBeVisible();
});

test("size, colour and pattern change the model, and the price follows", async ({ page }) => {
  await openStudio(page, "product=personalised-name-bonnet&name=Ama");
  await pick(page, "size", "s");
  await expect(viewer(page)).toHaveAttribute("data-opening-cm", "53");
  const small = amount(await page.getByTestId("studio-total").innerText());

  await pick(page, "size", "xl");
  await expect(viewer(page)).toHaveAttribute("data-opening-cm", "62");
  await expect.poll(async () => amount(await page.getByTestId("studio-total").innerText())).toBe(small + 20);

  await pick(page, "satin", (await page.locator('input[name="satin"]').nth(2).getAttribute("value"))!);
  await expect.poll(() => attr(page, "outer-colour")).toMatch(/^#[0-9a-f]{6}$/);
  const plainColour = await attr(page, "outer-colour");

  await pick(page, "pattern", "leopard");
  await expect(viewer(page)).toHaveAttribute("data-outer-colour", "pattern:leopard");
  await expect.poll(async () => amount(await page.getByTestId("studio-total").innerText())).toBe(small + 20 + 25);
  // Changing the colour or pattern never rebuilds the shape.
  await expect(viewer(page)).toHaveAttribute("data-opening-cm", "62");
  await page.locator('label:has(input[name="pattern"][value=""])').click();
  await expect(viewer(page)).toHaveAttribute("data-outer-colour", plainColour);
});

test("the bag, checkout and order keep the whole design", async ({ page, browser }) => {
  await openStudio(page, "product=personalised-name-bonnet");
  await page.getByTestId("studio-name").fill("Efua");
  await expect(viewer(page)).toHaveAttribute("data-embroidery", "true", { timeout: 30_000 });

  // A size is required before anything reaches the bag.
  await page.getByTestId("studio-add").click();
  await expect(page.getByText("Please choose a size first.")).toBeVisible();

  await pick(page, "size", "l");
  await pick(page, "pattern", "pearl-dots");
  await pick(page, "lining", "noir");
  await page.locator('label:has(input[name="extras"][value="gift-box"])').click();
  const studioTotal = amount(await page.getByTestId("studio-total").innerText());
  await page.getByTestId("studio-add").click();
  await expect(page.getByTestId("cart-count").first()).toHaveText("1");

  await page.goto("/cart");
  const line = page.getByTestId("cart-line").filter({ hasText: "Efua" }).first();
  const details = line.getByTestId("cart-personalization");
  for (const text of ["Large", "Pearl polka dots", "Noir satin lining", "Gift box"]) await expect(details).toContainText(text);
  const configId = (await line.getByTestId("cart-config-id").innerText()).replace("Design ", "");
  expect(configId).toMatch(/^CFG-[0-9A-Z]{5}-[0-9A-Z]{5}$/);
  // The server's price for the line is exactly what the studio showed.
  expect(amount(await line.locator("p.tabular-nums").first().innerText())).toBe(studioTotal);

  await page.goto("/checkout");
  await page.getByLabel("Email", { exact: true }).fill("e2e-guest@example.com");
  await page.getByLabel("First name", { exact: true }).fill("Efua");
  await page.getByLabel("Last name", { exact: true }).fill("Asante");
  await page.getByLabel(/^Phone/).fill("0241234567");
  await page.getByRole("button", { name: /continue to delivery/i }).click();
  await page.getByRole("combobox", { name: "Region" }).selectOption("Greater Accra");
  await page.getByLabel("Town / city", { exact: true }).fill("Accra");
  await page.getByLabel(/^Address/).fill("4 Liberation Road");
  await page.getByRole("button", { name: /continue to payment/i }).click();
  await page.getByTestId("pay-button").click();
  await page.getByRole("link", { name: "Pay now" }).click();
  await expect(page).toHaveURL(/\/order-confirmation\/MHM-/);
  // Phones render the summary twice (one copy inside a collapsed panel); check the visible one.
  const summary = page.getByText(`Design ${configId}`).filter({ visible: true }).first();
  await expect(summary).toBeVisible();
  await expect(summary).toContainText("Size: Large");
  const orderNumber = page.url().match(/MHM-[A-Z0-9-]+/)![0];

  // Staff see the same design, and can open it in 3D from the order's snapshot.
  const admin = await signInAsAdmin(browser);
  await admin.page.goto(`/admin/orders/${orderNumber}`);
  const design = admin.page.getByTestId("order-design").first();
  await expect(design).toContainText(configId);
  await expect(design).toContainText("Pearl polka dots");
  await admin.page.getByTestId("order-view-3d").first().click();
  await expect(admin.page.getByTestId("bonnet-viewer")).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
  await expect(admin.page.getByTestId("bonnet-viewer")).toHaveAttribute("data-outer-colour", "pattern:dots");
  await expect(admin.page.getByTestId("bonnet-viewer")).toHaveAttribute("data-opening-cm", "59");
  await admin.context.close();
});

test("without WebGL the studio shows the illustrated preview", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // Simulate a device without WebGL; 2D canvas keeps working.
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type.includes("webgl")) return null;
      return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/personalise?product=personalised-name-bonnet&name=Ama");
  await expect(viewer(page)).toHaveAttribute("data-status", "unsupported");
  await expect(page.getByText(/3D preview isn.t available on this device/)).toBeVisible();
  await expect(viewer(page).locator("svg").first()).toBeVisible();
  await expect(page.getByTestId("bonnet-canvas")).toHaveCount(0);
});

test("the homepage shows a personalised bonnet in 3D", async ({ page }) => {
  await page.goto("/");
  const showcase = page.getByTestId("bonnet-showcase");
  await showcase.scrollIntoViewIfNeeded();
  await expect(showcase).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
  await expect(showcase).toHaveAttribute("data-embroidery", "true");
  await expect(showcase.getByTestId("bonnet-canvas")).toBeVisible();
  // It sways on its own, and never blocks scrolling the page on a phone.
  const before = await showcase.getAttribute("data-azimuth-deg");
  await expect.poll(() => showcase.getAttribute("data-azimuth-deg"), { timeout: 10_000 }).not.toBe(before);
  const touchAction = await showcase.getByTestId("bonnet-canvas").evaluate((canvas) => getComputedStyle(canvas.parentElement!.parentElement!).touchAction);
  expect(touchAction).toBe("auto");
});

test("the homepage 3D bonnet is ready before it is scrolled to, and the old drawing never shows first", async ({ page }) => {
  await page.goto("/");
  const showcase = page.getByTestId("bonnet-showcase");
  // While it loads there is only a quiet note, never the illustration.
  await expect(showcase.locator("svg")).toHaveCount(0);
  // It loads in the background while the visitor is still at the top of the page.
  await expect(showcase).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(showcase).not.toBeInViewport();
  await showcase.scrollIntoViewIfNeeded();
  await expect(showcase.getByTestId("bonnet-canvas")).toBeVisible();
  await expect(showcase.getByTestId("showcase-loading")).toHaveCount(0);
  await expect(showcase.locator("svg")).toHaveCount(0);
});

test("without WebGL the homepage keeps the illustrated bonnet", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type.includes("webgl")) return null;
      return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto("/");
  const showcase = page.getByTestId("bonnet-showcase");
  await showcase.scrollIntoViewIfNeeded();
  await expect(showcase).toHaveAttribute("data-status", "unsupported");
  await expect(showcase.locator("svg").first()).toBeVisible();
  await expect(showcase.getByTestId("bonnet-canvas")).toHaveCount(0);
});

test("admin: model upload is validated, previewed in 3D, and load errors are handled", async ({ browser, isMobile }) => {
  test.skip(isMobile, "Admin set-up is checked on desktop.");
  const { context, page } = await signInAsAdmin(browser);
  await page.goto("/admin/products?q=luxury");
  const href = await page.locator('a[href^="/admin/products/"]').filter({ hasText: /Luxury Satin Bonnet/ }).first().getAttribute("href");
  await page.goto(`${href}/customization`);
  await expect(page.getByTestId("bonnet-viewer")).toHaveAttribute("data-status", "ready", { timeout: 60_000 });
  await expect(page.getByTestId("options-size").locator("li")).toHaveCount(3);

  // Not a GLB: refused by content, not by file name.
  await page.getByTestId("model-file").setInputFiles({ name: "bonnet.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("<html>not a model</html>") });
  await expect(page.getByRole("alert").filter({ hasText: "Upload a .glb file" })).toBeVisible();

  // A valid model passes the checks; this test server has no Cloudinary, so storage is refused (as in production).
  await page.getByTestId("model-file").setInputFiles(E2E_MODEL_FILE);
  await expect(page.getByRole("alert").filter({ hasText: /need Cloudinary/ })).toBeVisible();

  // With storage stubbed, the uploaded model is matched to zones and previewed.
  await page.route("**/api/admin/models", (route) =>
    route.fulfill({ json: { ok: true, url: "/uploads/e2e-reference.glb", meshNames: ["Outer", "Lining", "Band", "Stitching"], materialNames: [] } }),
  );
  await page.route("**/uploads/e2e-reference.glb", (route) => route.fulfill({ body: readFileSync(E2E_MODEL_FILE), contentType: "model/gltf-binary" }));
  await page.getByTestId("model-file").setInputFiles(E2E_MODEL_FILE);
  await expect(page.getByTestId("model-parts")).toContainText("Band");
  await expect(page.getByTestId("bonnet-viewer")).toHaveAttribute("data-source", "uploaded", { timeout: 60_000 });
  await expect(page.getByTestId("bonnet-viewer")).toHaveAttribute("data-zones", "outer,lining,band,stitching");

  // A model that can't be fetched shows an error state with a retry, not a broken page.
  await page.unroute("**/api/admin/models");
  await page.route("**/api/admin/models", (route) => route.fulfill({ json: { ok: true, url: "/uploads/missing-model.glb", meshNames: ["Outer"], materialNames: [] } }));
  await page.getByTestId("model-file").setInputFiles(E2E_MODEL_FILE);
  await expect(page.getByTestId("bonnet-viewer")).toHaveAttribute("data-status", "error", { timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  // Nothing was saved: the sample studio is unchanged for other tests.
  await context.close();
});

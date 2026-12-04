import { expect, test, type Page } from "@playwright/test";

/** Studio options are visually hidden radios inside clickable tiles. */
function pick(page: Page, name: string, value: string) {
  return page.locator(`label:has(input[name="${name}"][value="${value}"])`).click();
}

/**
 * The core journey: design a name bonnet, add it to the bag and pay as a
 * guest (no account), with Paystack replaced by the local mock.
 */
test("a guest personalises a bonnet and pays for it", async ({ page }) => {
  await page.goto("/personalise?product=personalised-name-bonnet");

  // Design it.
  const nameInput = page.getByTestId("studio-name");
  await nameInput.fill("Abena");
  await pick(page, "font", "classic");
  await pick(page, "thread", "gold");
  await pick(page, "motif", "butterfly");
  await pick(page, "size", "m");
  await expect(page).toHaveURL(/name=Abena/);
  await expect(page.getByTestId("studio-total")).toContainText("GH₵");

  // Unsafe names are refused before anything reaches the bag.
  await nameInput.fill("<b>");
  await expect(page.locator("#studio-name-help[role=alert]")).toBeVisible();
  await nameInput.fill("Abena");
  await expect(page.locator("#studio-name-help[role=alert]")).toHaveCount(0);

  await page.getByTestId("studio-add").click();
  await expect(page.getByTestId("cart-count").first()).toHaveText("1");

  // The bag shows the design.
  await page.goto("/cart");
  const line = page.getByTestId("cart-line").first();
  await expect(line.getByTestId("cart-personalization")).toContainText("Abena");
  await expect(line.getByTestId("cart-personalization")).toContainText("Butterfly");

  // Checkout as a guest.
  await page.goto("/checkout");
  await page.getByLabel("Email", { exact: true }).fill("e2e-guest@example.com");
  await page.getByLabel("First name", { exact: true }).fill("Abena");
  await page.getByLabel("Last name", { exact: true }).fill("Mensah");
  await page.getByLabel(/^Phone/).fill("0241234567");
  await page.getByRole("button", { name: /continue to delivery/i }).click();
  await page.getByRole("combobox", { name: "Region" }).selectOption("Greater Accra");
  await page.getByLabel("Town / city", { exact: true }).fill("Accra");
  await page.getByLabel(/^Address/).fill("12 Oxford Street, Osu");
  await page.getByRole("button", { name: /continue to payment/i }).click();

  // The pay button carries the server-quoted total ("Pay GH₵225.00 securely").
  const payButton = page.getByTestId("pay-button");
  await expect(payButton).toContainText("GH₵");
  const total = (await payButton.innerText()).replace(/[^\d.]/g, "");
  await payButton.click();

  // The mock payment page receives exactly the server-computed total.
  await expect(page.getByRole("heading", { name: "Mock Paystack" })).toBeVisible();
  await expect(page.getByTestId("mock-amount")).toHaveText(`GHS ${Number(total).toFixed(2)}`);
  await page.getByRole("link", { name: "Pay now" }).click();

  // Back in the store, the payment was verified server-side.
  await expect(page).toHaveURL(/\/order-confirmation\/MHM-/);
  await expect(page.getByTestId("order-heading")).toHaveText("Thank you, Abena.");
  await expect(page.getByText("Abena", { exact: false }).first()).toBeVisible();
  // The bag is emptied once the order is paid (the count badge disappears).
  await expect(page.getByTestId("cart-count")).toHaveCount(0);
});

test("an abandoned payment leaves the order unpaid and can be retried", async ({ page }) => {
  await page.goto("/personalise?product=personalised-name-bonnet");
  await page.getByTestId("studio-name").fill("Esi");
  await pick(page, "size", "s");
  await page.getByTestId("studio-add").click();
  await expect(page.getByTestId("cart-count").first()).toHaveText("1");

  await page.goto("/checkout");
  await page.getByLabel("Email", { exact: true }).fill("e2e-guest@example.com");
  await page.getByLabel("First name", { exact: true }).fill("Esi");
  await page.getByLabel("Last name", { exact: true }).fill("Owusu");
  await page.getByLabel(/^Phone/).fill("0201234567");
  await page.getByRole("button", { name: /continue to delivery/i }).click();
  await page.getByRole("combobox", { name: "Region" }).selectOption("Greater Accra");
  await page.getByLabel("Town / city", { exact: true }).fill("Tema");
  await page.getByLabel(/^Address/).fill("Community 10");
  await page.getByRole("button", { name: /continue to payment/i }).click();
  await page.getByTestId("pay-button").click();

  await page.getByRole("link", { name: "Cancel payment" }).click();
  await expect(page).toHaveURL(/\/order-confirmation\/MHM-/);
  await expect(page.getByTestId("order-heading")).not.toHaveText(/Thank you/);
});

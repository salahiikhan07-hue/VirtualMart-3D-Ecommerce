import { randomBytes } from "node:crypto";
import { expect } from "@playwright/test";

// Called only by integration.mjs after its disposable database check.
export async function journey(browser, baseURL) {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1000, height: 650 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  page.setDefaultTimeout(12000);
  const click = (name) => page.getByText(name, { exact: true }).first().click();
  const field = (label, value) =>
    page.getByLabel(label, { exact: true }).fill(value);
  const credentials = async () => {
    await field("Email", "journey@example.test");
    await field("Password", password);
  };
  const password = randomBytes(16).toString("hex");
  await page.goto("/");
  await page.locator(".login").click();
  await click("Create account");
  await field("Full name", "Journey Tester");
  await credentials();
  await click("Register");
  await page.waitForURL("**/profile");
  await click("Sign out");
  await page.waitForURL(baseURL + "/");
  await page.locator(".login").click();
  await credentials();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/profile");
  await page.goto("/");
  await click("Enter Virtual Store");
  await click("Collect basket");
  await expect(page.getByText(/Basket collected/)).toBeVisible();
  await page.waitForTimeout(600);
  const coord = async (axis) =>
    Number(
      (await page.locator(".vmMap path").getAttribute("transform")).match(
        /-?[\d.]+/g,
      )[axis],
    );
  await expect(page.locator(".vmMap")).toContainText("Spices");
  await page.keyboard.down("w");
  await expect
    .poll(() => coord(1), { timeout: 25000, intervals: [50] })
    .toBeLessThan(-8);
  await page.keyboard.up("w");
  await page.mouse.move(360, 300);
  await page.mouse.down();
  await page.mouse.move(674, 300, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.down("w");
  await expect
    .poll(() => coord(0), { timeout: 8000, intervals: [40] })
    .toBeGreaterThan(1.13);
  await page.keyboard.up("w");
  const picker = page.getByLabel("Choose a product");
  await expect(picker).toContainText("Turmeric");
  await picker.selectOption({ index: 0 });
  await page.getByRole("button", { name: /Inspect ·/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Turmeric");
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await expect(page.locator(".vmBasket")).toContainText("₹39");

  await page.waitForTimeout(950);
  await page.keyboard.press("b");
  await click("Open basket page");
  await expect(page.locator(".cartTotal")).toContainText("₹79");
  await click("Proceed to Checkout");
  await click("+ Add address");
  for (const [label, value] of Object.entries({
    "Address label": "Home",
    Recipient: "Journey Tester",
    "Delivery phone": "9876543210",
    "Street address": "QA Road",
    City: "Pune",
    State: "Maharashtra",
    "PIN code": "411001",
  }))
    await field(label, value);
  await click("Save address");
  await expect(page.getByText("Place order")).toBeEnabled();
  await page.getByLabel(/Online payment/).check();
  await page.getByLabel("Demo result").selectOption("APPROVE");
  await click("Place demo order");
  await page.waitForURL("**/orders?placed=*");
  await expect(page.getByText("Order confirmed")).toBeVisible();
  await page.goto("/orders");
  await click("View items");
  await expect(page.getByText(/Turmeric/).first()).toBeVisible();
  expect(errors).toEqual([]);
  await page.close();
  console.log(
    "PASS continuous customer journey with spice aisle, demo approval and reloaded order history",
  );
}

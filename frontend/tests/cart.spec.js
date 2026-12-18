import { test, expect } from "@playwright/test";
import { normalize, summarize, updateCart } from "../src/features/basket/cart";
test.use({ channel: "chrome" });
test("reject invalid quantities and calculate delivery after discounts", () => {
  const items = [["Fruit", "Test", "1", 100, "", 140]];
  items[0].product = { stockQuantity: 8, id: 45 };
  const cart = { 0: 4 };
  for (const delta of [-5, 0, 1.5, NaN, Infinity, "2", 5])
    expect(updateCart(cart, items, 0, delta)).toEqual(cart);
  expect(normalize({ 0: 99, 1: 5 }, items)).toEqual({ 0: 8 });
  expect(normalize({ 0: -5 }, items)).toEqual({});
  expect(summarize(cart, items)).toMatchObject({
    mrp: 560,
    discount: 160,
    total: 400,
    delivery: 40,
    payable: 440,
  });
  expect(summarize({ 0: 5 }, items)).toMatchObject({
    delivery: 0,
    payable: 500,
  });
  expect(summarize({}, items).payable).toBe(0);
  expect(updateCart(cart, items, 0, 4)).toEqual({ 0: 8 });
});
test("guest basket, offers, checkout and empty state", async ({ page }) => {
  await page.goto(
    (process.env.STORE_URL || "http://localhost:5173") + "/products",
  );
  await page.evaluate(() => localStorage.setItem("vm-basket", "broken"));
  await page.reload();
  await page.getByLabel("Add Strawberries", { exact: true }).click();
  await page.getByLabel("Add Orange juice", { exact: true }).click();
  await page.locator('nav a[href="/basket"]').click();
  const summary = page.locator(".cartSummary");
  await expect(summary).toContainText("−₹40");
  await expect(page.locator(".cartTotal")).toContainText("₹250");
  await page.getByLabel("Increase Strawberries").click();
  await page.getByLabel("Decrease Strawberries").click();
  await expect(page.getByLabel("Decrease Strawberries")).toBeDisabled();
  await page.reload();
  await expect(page.locator(".cartTotal")).toContainText("₹250");
  await page.screenshot({ path: "dist/basket.png" });
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  for (let i = 0; i < 4; i++)
    await page.getByLabel("Increase Strawberries").click();
  await expect(summary).toContainText("Free");
  await page.getByText("Proceed to Checkout").click();
  await expect(page).toHaveURL(/checkout$/);
  await expect(page.locator(".cartTotal")).toContainText("₹690");
  await page.getByText("Edit basket").click();
  await page.getByLabel("Remove Strawberries").click();
  await page.getByLabel("Remove Orange juice").click();
  await expect(page.getByText("Your basket is empty")).toBeVisible();
  await page.getByText("Continue Shopping").click();
  await expect(page).toHaveURL(/products$/);
});

test("delivery addition preserves two decimal places", () => {
  const items = [["Fruit", "Sample", "1", 4.02]];
  expect(summarize({ 0: 1 }, items).payable).toBe(44.02);
});

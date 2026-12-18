import { aim } from "./aim";
import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  viewport: { width: 1000, height: 650 },
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
test("collect, carry, edit, switch views and remove", async ({ page }) => {
  test.setTimeout(70000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    (process.env.STORE_URL || "http://localhost:5173") + "/virtual-store",
  );
  await page.getByText("Collect basket").waitFor();
  await page.waitForTimeout(500);
  await page.mouse.click(95, 490);
  await expect(page.getByText(/Basket collected/)).toBeVisible();
  await page.mouse.click(207, 324);
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await page.waitForTimeout(850);
  const point = await aim(page, "Pasta", 274, 298, 422);
  await page.mouse.click(point.x, point.y);
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await page.waitForTimeout(850);
  const top = page.locator(".vmBasket");
  await expect(top).toContainText("2 · ₹240");
  await page.keyboard.down("w");
  await page.waitForTimeout(500);
  await page.keyboard.up("w");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "dist/carry.png" });
  await page.mouse.click(800, 535);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByText("Continue shopping").click();
  await page.keyboard.press("b");
  await page.getByLabel("Increase Pasta").click();
  await expect(page.getByRole("dialog")).toContainText("Subtotal ₹350");
  await page.getByLabel("Decrease Pasta").click();
  await page.getByLabel("Remove Pasta").click();
  await page.getByText("Continue shopping").click();
  await expect(top).toContainText("1 · ₹130");
  await page.getByText("Shop in 2D").click();
  await page.getByLabel("Add Whole milk", { exact: true }).click();
  await page.locator('footer a[href="/virtual-store"]').click();
  await expect(top).toContainText("2 · ₹205");
  await page.reload();
  await expect(top).toContainText("2 · ₹205");
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(550);
  await page.screenshot({ path: "dist/mobile-carry.png" });
  await top.click();
  await page.getByLabel("Remove Whole milk").click();
  await page.getByLabel("Remove Green apples").click();
  await expect(page.getByRole("dialog")).toContainText("Your basket is empty");
  await expect(top).toContainText("0 · ₹0");
  expect(errors).toEqual([]);
});

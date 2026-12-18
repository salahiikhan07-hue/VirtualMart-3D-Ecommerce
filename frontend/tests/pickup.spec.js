import { aim } from "./aim";
import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  viewport: { width: 1000, height: 650 },
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
test("aim, inspect, rotate, reserve stock and return", async ({ page }) => {
  test.setTimeout(70000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await page.goto(
    (process.env.STORE_URL || "http://localhost:5173") + "/virtual-store",
  );
  await page.getByText("Collect basket").waitFor();
  await page.waitForTimeout(700);
  await aim(page, "Pasta", 274, 298, 422);
  await expect(page.locator(".vmTarget")).toContainText("Pasta");
  await page.keyboard.press("e");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Pasta");
  await page.waitForTimeout(550);
  await page.screenshot({ path: "dist/detail.png" });
  await page.getByLabel("Rotate right").click();
  const qty = page.getByLabel("Quantity");
  const max = Number(await qty.getAttribute("max"));
  const add = dialog.getByRole("button", { name: /Add to Basket/ });
  await qty.fill(String(max + 1));
  await expect(add).toBeDisabled();
  await qty.fill(String(max));
  await page.getByText("Sound off").click();
  await add.click();
  await expect(page.locator(".vmBasket")).toContainText("₹" + max * 110);
  await page.waitForTimeout(950);
  await page.mouse.move(345, 274);
  await page.locator(".vmBasket").click();
  await expect(page.getByLabel("Increase Pasta")).toBeDisabled();
  await page.getByLabel("Remove Pasta").click();
  await page.getByText("Continue shopping").click();
  const point = await aim(page, "Pasta", 274, 298, 422);
  await page.mouse.click(point.x, point.y);
  await expect(dialog).toContainText(max + " in stock");
  await expect(dialog).toContainText("Sound on");
  await page.getByText("Close ×").click();
  await expect(page.locator(".vmBasket")).toContainText("₹0");
  expect(errors).toEqual([]);
});

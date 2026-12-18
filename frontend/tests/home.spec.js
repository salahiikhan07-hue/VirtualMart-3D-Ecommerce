import { test, expect } from "@playwright/test";
test.use({ channel: "chrome" });
test("responsive shopping journey", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto((process.env.STORE_URL || "http://localhost:5173") + "/");
    await page.waitForSelector("h1");
    await page.evaluate(() => document.fonts.ready);
    await page.locator("img").evaluateAll((images) => Promise.all(images.map(img=>img.decode())));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    console.log(width, await page.locator("h1").boundingBox());
    if (width === 1440) await page.screenshot({ path: "dist/home.png" });
    if (width < 1021) await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.locator("nav a")).toHaveCount(6);
    for (const link of await page.locator("nav a").all())
      await expect(link).toBeVisible();
  }
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator(".categories a").first().click();
  await page.getByLabel("Add Strawberries").click();
  await page.reload();
  await page.locator('.mobile[href="/basket"]').click();
  await expect(page.getByText("Subtotal ₹120")).toBeVisible();
  await page.getByLabel("Remove Strawberries").click();
  for (const path of [
    "virtual-store",
    "products",
    "categories",
    "orders",
    "login",
    "profile",
  ]) {
    await page.goto(
      (process.env.STORE_URL || "http://localhost:5173") + "/" + path,
    );
    await expect(page.locator("main")).not.toBeEmpty();
  }
  expect(errors).toEqual([]);
});

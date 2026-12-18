import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  viewport: { width: 1100, height: 680 },
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
test("four back wall fridges share the guest basket", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto(
    (process.env.STORE_URL || "http://127.0.0.1:5177") + "/virtual-store",
  );
  const map = page.locator(".vmMap");
  for (const id of ["F1", "F2", "F3", "F4"])
    await expect(map).toContainText(id, { timeout: 15000 });
  await page.getByText("Collect basket", { exact: true }).click();
  const pos = async (axis) =>
    Number(
      (await map.locator("path").first().getAttribute("transform")).match(
        /-?[\d.]+/g,
      )[axis],
    );
  async function walk(key, axis, dir, target) {
    await page.keyboard.down(key);
    try {
      await expect
        .poll(async () => dir * (await pos(axis)), {
          timeout: 18000,
          intervals: [30],
        })
        .toBeGreaterThan(dir * target);
    } finally {
      await page.keyboard.up(key);
    }
  }
  await walk("w", 1, -1, -9.62);
  await walk("a", 0, -1, -8.51);
  for (const [i, x] of [-8.65, -5.55, 5.55, 8.65].entries()) {
    if (i) await walk("d", 0, 1, x - 0.12);
    await page.waitForTimeout(450);
    await expect(
      page.getByLabel("Choose a product").locator("option"),
    ).toHaveCount(3);
    await page.screenshot({ path: "dist/fridge.png" });
    // Aim at an actual bottle, avoiding shelf edges and handles.
    let hit = false;
    for (const px of [550, 515, 575, 480, 620, 440, 680]) {
      await page.mouse.move(px, 470);
      await page.waitForTimeout(180);
      if (await page.locator(".vmTarget").isVisible()) {
        await page.mouse.click(px, 470);
        hit = true;
        break;
      }
    }
    expect(hit).toBe(true);
    await page
      .getByRole("button", { name: /Add to Basket/ })
      .click({ timeout: 4000 });
    await page.waitForTimeout(950);
    await expect(page.locator(".vmBasket")).toContainText(String(i + 1));
  }
  await page.keyboard.down("w");
  await page.waitForTimeout(750);
  await page.keyboard.up("w");
  expect(await pos(1)).toBeGreaterThan(-10.54);
});

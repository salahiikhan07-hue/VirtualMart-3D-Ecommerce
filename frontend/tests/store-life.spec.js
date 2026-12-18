import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  viewport: { width: 1100, height: 680 },
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
test("trolley, shared contents and sliding refrigerator controls", async ({
  page,
}) => {
  test.setTimeout(75000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    (process.env.STORE_URL || "http://127.0.0.1:5177") + "/virtual-store",
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Collect basket").waitFor();
  await button("Use trolley").click();
  await expect(button("Use basket")).toBeVisible();
  const z = async () =>
    Number(
      (await page.locator(".vmMap path").getAttribute("transform")).match(
        /-?[\d.]+/g,
      )[1],
    );
  await page.keyboard.down("w");
  await expect.poll(z, { timeout: 7000, intervals: [40] }).toBeLessThan(5.45);
  await page.keyboard.up("w");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "dist/trolley.png" });
  await button("Third person").click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "dist/push.png" });
  await button("First person").click();
  await page.keyboard.down("w");
  await expect.poll(z, { timeout: 18000, intervals: [35] }).toBeLessThan(-8.55);
  await page.keyboard.up("w");
  await button("Use basket").click();
  await page.keyboard.down("w");
  await expect.poll(z, { intervals: [35] }).toBeLessThan(-9.6);
  await page.keyboard.up("w");
  await page.keyboard.down("d");
  await expect(button("Close fridge F3")).toBeVisible({ timeout: 7000 });
  await page.waitForTimeout(270);
  await page.keyboard.up("d");
  await button("Close fridge F3").click();
  await expect(button("Open fridge F3")).toBeVisible();
  await page.waitForTimeout(650);
  await button("Open fridge F3").click();
  await page.waitForTimeout(650);
  await page.screenshot({ path: "dist/door.png" });
  await page.getByRole("button", { name: /^Inspect .*left/ }).click();
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await page.waitForTimeout(1000);
  await button("Use trolley").click();
  await expect(page.locator(".vmBasket")).toContainText("1");
  await button("Use basket").click();
  await expect(page.locator(".vmBasket")).toContainText("1");
  expect(errors).toEqual([]);
});

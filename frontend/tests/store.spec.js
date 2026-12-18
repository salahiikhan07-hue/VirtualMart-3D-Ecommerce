import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  viewport: { width: 1000, height: 650 },
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
test("walk through store", async ({ page }) => {
  test.setTimeout(75000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await page.goto(process.env.STORE_URL || "http://localhost:5173");
  await page.getByText("Enter Virtual Store").click();
  const marker = page.locator(".vmMap path");
  await expect(marker).toHaveAttribute("transform", /translate/, {
    timeout: 20000,
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: "dist/shop.png" });
  const here = async () =>
    (await marker.getAttribute("transform")).match(/-?[\d.]+/g).map(Number);
  async function walk(key, index, value, sign) {
    await page.keyboard.down(key);
    await expect
      .poll(async () => sign * (await here())[index], {
        timeout: 15000,
        intervals: [80],
      })
      .toBeGreaterThan(sign * value);
    await page.keyboard.up(key);
  }
  await page.getByText("Collect basket").click();
  await expect(page.getByText(/Basket collected/)).toBeVisible();
  const facing = await page.evaluate(async () => {
    const { nearby } = await import("/src/three/Market.jsx");
    return [0, Math.PI, Math.PI / 2].map(
      (yaw) => nearby(-3, 1, yaw)?.[4] ?? null,
    );
  });
  expect(facing).toEqual(["Groceries", "Fruits", null]);
  await walk("s", 1, 11.5, 1);
  expect((await here())[1]).toBeLessThan(11.69);
  await walk("w", 1, 6.25, -1);
  await walk("a", 0, -2.7, -1);
  await walk("w", 1, 4.26, -1);
  await page.waitForTimeout(300);
  console.log(await here());
  expect((await here())[1]).toBeGreaterThan(4.06);
  const picker = page.getByLabel("Choose a product");
  await expect(picker).toHaveValue("0");
  await picker.selectOption("22");
  await page.locator(".vmPicker button").click();
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await expect(page.getByRole("status")).toContainText("Oranges");
  await expect(page.locator(".vmTop")).toContainText("1");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("Exit store").click();
  await expect(page.locator("h1")).toBeVisible();
  expect(errors).toEqual([]);
});

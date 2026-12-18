import { preview } from "vite";
import { chromium, expect } from "@playwright/test";
const server = await preview({
  configFile: false,
  preview: {
    host: "127.0.0.1",
    port: 5197,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:18089" },
  },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:5197",
    viewport: { width: 1000, height: 650 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status());
  });
  await page.route("**/api/**", (r) =>
    r.request().method() === "GET" ? r.continue() : r.abort(),
  );
  await page.goto("/");
  await expect(page.locator(".categories a")).toHaveCount(12, {
    timeout: 30000,
  });
  await page.goto("/products");
  await expect(page.locator("article")).toHaveCount(88, { timeout: 30000 });
  await page.locator("img").evaluateAll((images) =>
    Promise.all(
      images.map((i) => {
        i.loading = "eager";
        return i.decode();
      }),
    ),
  );
  await page.goto("/virtual-store");
  await page
    .getByText("Collect basket", { exact: true })
    .click({ timeout: 45000 });
  await page.waitForTimeout(700);
  await page.mouse.click(207, 324);
  await page
    .getByRole("button", { name: /Add to Basket/ })
    .click({ timeout: 8000 });
  await page.waitForTimeout(1000);
  await page.goto("/basket");
  await expect(page.getByLabel("Remove Green apples")).toBeVisible({
    timeout: 15000,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click({ timeout: 15000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  expect(errors).toEqual([]);
  console.log(
    "PASS guest browser check: home, 12 categories, 88 products, image decode, 3D guest pickup, basket, mobile width",
  );
} finally {
  await browser.close();
  await server.close();
}

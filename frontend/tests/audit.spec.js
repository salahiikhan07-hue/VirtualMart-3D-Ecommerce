import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  viewport: { width: 1000, height: 650 },
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
const base = process.env.STORE_URL || "http://127.0.0.1:5177";
test("public routes, images and console", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error")
      errors.push(m.location().url + " " + m.text().slice(0, 160));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  page.on("requestfailed", (r) => {
    if (r.failure()?.errorText !== "net::ERR_ABORTED") errors.push(r.url());
  });
  await page.goto(base);
  await page.waitForSelector("h1");
  const links = await page
    .locator("a[href]")
    .evaluateAll((nodes) => [
      ...new Set(
        nodes
          .filter((n) => n.origin === location.origin)
          .map((n) => n.pathname),
      ),
    ]);
  console.log("home paths", links.join(","));
  for (const path of new Set([
    ...links,
    "/delivery",
    "/admin",
    "/basket",
    "/checkout",
    "/products",
  ])) {
    if (path === "/virtual-store") continue;
    await page.goto(base + path, { waitUntil: "networkidle" });
    expect(
      (await page.locator("body").innerText()).trim().length,
      path,
    ).toBeGreaterThan(10);
    await page.locator("img").evaluateAll((images) =>
      Promise.all(
        images.map((i) => {
          i.loading = "eager";
          return i.decode();
        }),
      ),
    );
  }
  expect(errors).toEqual([]);
});
test("3D walking frame sample", async ({ page }) => {
  await page.addInitScript(() => {
    window.draws = 0;
    for (const name of [
      "drawElements",
      "drawArrays",
      "drawElementsInstanced",
      "drawArraysInstanced",
    ]) {
      const original = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function (...args) {
        window.draws++;
        return original.apply(this, args);
      };
    }
  });
  const start = Date.now();
  await page.goto(base + "/virtual-store");
  await expect(page.locator(".vmMap path")).toHaveAttribute(
    "transform",
    /translate/,
    { timeout: 20000 },
  );
  const ready = Date.now() - start;
  await page.keyboard.down("w");
  const stats = await page.evaluate(async () => {
    const intervals = [];
    let rendered = 0,
      prev = window.draws;
    let last = performance.now(),
      begin = last;
    while (last - begin < 3000) {
      await new Promise(requestAnimationFrame);
      if (window.draws !== prev) rendered++;
      prev = window.draws;
      const t = performance.now();
      intervals.push(t - last);
      last = t;
    }
    const gl = document.querySelector("canvas").getContext("webgl2");
    return {
      renderHz: (1000 * rendered) / (last - begin),
      fps: (1000 * intervals.length) / (last - begin),
      p95: intervals.sort((a, b) => a - b)[Math.floor(intervals.length * 0.95)],
      lost: gl?.isContextLost(),
    };
  });
  await page.keyboard.up("w");
  console.log("3D sample", ready, stats);
  expect(stats.lost).toBe(false);
  expect(stats.renderHz).toBeGreaterThan(0);
  expect(stats.fps).toBeGreaterThan(0);
});

import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const side of [-1, 1]) {
    const p = await browser.newPage({
      baseURL: process.env.STORE_URL || "http://127.0.0.1:5177",
      viewport: { width: 1200, height: 720 },
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("/");
    await expect(p.locator(".categories a")).toHaveCount(12);
    if (side === -1) await p.screenshot({ path: "../docs/home.png" });
    await p.goto("/products");
    await expect(p.locator("article")).toHaveCount(88);
    const imgs = p.locator('article img[src^="/departments/"]');
    await expect(imgs).toHaveCount(16);
    await imgs.evaluateAll((nodes) =>
      Promise.all(nodes.map((n) => n.decode())),
    );
    await p.goto("/virtual-store");
    await p.getByText("Collect basket", { exact: true }).click();
    const pos = async (i) =>
      Number(
        (await p.locator(".vmMap path").getAttribute("transform")).match(
          /-?[\d.]+/g,
        )[i],
      );
    async function move(k, i, to, dir) {
      await p.keyboard.down(k);
      try {
        await expect
          .poll(async () => dir * (await pos(i)), {
            timeout: 10000,
            intervals: [30],
          })
          .toBeGreaterThan(dir * to);
      } finally {
        await p.keyboard.up(k);
      }
    }
    await move("w", 1, 5.9, -1);
    await move(side < 0 ? "a" : "d", 0, side * 11.07, side);
    await move("w", 1, 4.06, -1);
    await p.mouse.move(600, 290);
    await p.mouse.down();
    await p.mouse.move(600 + 314 * side, 330, { steps: 6 });
    await p.mouse.up();
    for (const [i, slug] of (side < 0
      ? ["clothing", "footwear"]
      : ["bakery", "frozen"]
    ).entries()) {
      if (i) await move(side < 0 ? "d" : "a", 1, -3.96, -1);
      const picker = p.getByLabel("Choose a product");
      await expect(picker.locator("option")).toHaveCount(4);
      await p.waitForTimeout(500);
      await p.screenshot({ path: "../docs/" + slug + ".png" });
      const label = await picker.locator("option").first().innerText();
      await p.getByRole("button", { name: /^Inspect .*left/ }).click();
      await p.getByRole("button", { name: /Add to Basket/ }).click();
      await p.waitForTimeout(900);
      console.log(slug, label);
    }
    await p.goto("/basket");
    await expect(p.getByRole("button", { name: /Remove / })).toHaveCount(2);
    expect(errors).toEqual([]);
    await p.close();
  }
} finally {
  await browser.close();
}

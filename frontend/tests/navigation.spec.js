import { aim } from "./aim";
import { test, expect } from "@playwright/test";
test.use({
  channel: "chrome",
  viewport: { width: 1000, height: 650 },
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
test.beforeEach(async ({ page }) => {
  await page.goto(
    (process.env.STORE_URL || "http://localhost:5173") + "/virtual-store",
  );
  await expect(page.locator(".vmMap path")).toHaveAttribute(
    "transform",
    /translate/,
    { timeout: 20000 },
  );
  await page.waitForTimeout(500);
});
test("click products, keyboard controls, pointer lock and 2D basket", async ({
  page,
}) => {
  await page.keyboard.press("e");
  await expect(page.getByText(/Basket collected/)).toBeVisible();
  await page.mouse.click(207, 324);
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await page.waitForTimeout(850);
  await expect(page.locator(".vmTop")).toContainText("1");
  const point = await aim(page, "Pasta", 274, 298, 422);
  await page.mouse.click(point.x, point.y);
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await page.waitForTimeout(850);
  await expect(page.locator(".vmTop")).toContainText("2");
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("vm-basket"))),
  ).toEqual({ 9: 1, 23: 1 });
  await page.getByText("Third person").click();
  await page.waitForTimeout(350);
  await page.getByText("First person").click();
  await page.getByText("Mouse look").click();
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true);
  await page.mouse.move(550, 350);
  await page.keyboard.press("Escape");
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(false);
  await page.keyboard.down("Shift");
  await page.keyboard.down("ArrowRight");
  await expect
    .poll(async () =>
      parseFloat(
        (await page.locator(".vmMap path").getAttribute("transform")).split(
          "(",
        )[1],
      ),
    )
    .toBeGreaterThan(1);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.up("Shift");
  await page.getByText("Shop in 2D").click();
  await page.getByLabel("Add Pasta", { exact: true }).press("Enter");
  await page.locator('a.mobile[href="/basket"]').click();
  await expect(page.locator("main")).toContainText("Pasta");
});
test("sprint into each fixture and boundary from clear floor", async ({
  page,
}) => {
  const results = await page.evaluate(async () => {
    const { advance } = await import("/src/three/StorePage.jsx");
    const { plan, clear } = await import("/src/three/Market.jsx");
    const errors = [];
    for (const [x, z, w, d, name] of plan.filter((f) => f[5] < 10)) {
      for (const [sx, sz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const p = { x: x + sx * (w / 2 + 1), z: z + sz * (d / 2 + 1), yaw: 0 };
        if (!clear(p.x, p.z)) continue;
        for (let j = 0; j < 20; j++) advance(p, -sx, sz, 6, 0.12);
        if (
          Math.max(Math.abs(p.x - x) - w / 2, Math.abs(p.z - z) - d / 2) <
            0.319 ||
          !clear(p.x, p.z)
        )
          errors.push(name);
      }
    }
    for (const [x, z] of [
      [13, 0],
      [-13, 0],
      [0, -9],
      [0, 11],
    ]) {
      const p = { x, z, yaw: 0 };
      for (let j = 0; j < 30; j++) advance(p, x, -z, 6, 0.1);
      if (!clear(p.x, p.z)) errors.push("boundary");
    }
    return errors;
  });
  expect(results).toEqual([]);
});
test.describe("touch", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("mobile joystick and action", async ({ page }) => {
    await page.locator(".vmUse").tap();
    await expect(page.getByText(/Basket collected/)).toBeVisible();
    const client = await page.context().newCDPSession(page);
    for (const [type, y] of [
      ["touchStart", 772],
      ["touchMove", 728],
    ])
      await client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: [{ x: 72, y }],
      });
    await expect
      .poll(async () =>
        Number(
          (await page.locator(".vmMap path").getAttribute("transform"))
            .split(" ")[1]
            .split(")")[0],
        ),
      )
      .toBeLessThan(9);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  });
});
test("review at both registers without leaving the store", async ({ page }) => {
  await page.mouse.click(207, 324);
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await page.waitForTimeout(850);
  await expect(page.locator(".vmTop")).toContainText("1");
  const position = async (axis) =>
    Number(
      (await page.locator(".vmMap path").getAttribute("transform")).match(
        /-?[\d.]+/g,
      )[axis],
    );
  async function move(key, axis, target) {
    await page.keyboard.down(key);
    await expect
      .poll(() => position(axis), { intervals: [40] })
      .toBeGreaterThan(target);
    await page.keyboard.up(key);
  }
  await move("s", 1, 10.55);
  for (const x of [3.8, 7.4]) {
    await move("d", 0, x);
    const button = page.getByRole("button", {
      name: "Review basket at checkout",
    });
    await expect(button).toBeVisible();
    if (x < 5) await button.click();
    else await page.keyboard.press("e");
    const receipt = page.getByRole("dialog");
    await expect(receipt).toContainText(x < 5 ? "Checkout 01" : "Checkout 02");
    await expect(receipt).toContainText("Green apples");
    await expect(receipt).toContainText("Subtotal ₹130");
    if (x > 5) {
      await page.waitForURL("**/checkout", { timeout: 15000 });
      await expect(page.getByText("Sign in to order")).toBeVisible();
      return;
    }
    await receipt.getByText("Continue shopping").click();
    await expect(receipt).not.toBeVisible();
  }
});

test("review at both new registers without leaving the store", async ({
  page,
}) => {
  await page.mouse.click(207, 324);
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await page.waitForTimeout(850);
  await expect(page.locator(".vmTop")).toContainText("1");
  const position = async (axis) =>
    Number(
      (await page.locator(".vmMap path").getAttribute("transform")).match(
        /-?[\d.]+/g,
      )[axis],
    );
  async function move(key, axis, target) {
    await page.keyboard.down(key);
    await expect
      .poll(async () => (axis === 0 ? -1 : 1) * (await position(axis)), {
        intervals: [40],
      })
      .toBeGreaterThan(target);
    await page.keyboard.up(key);
  }
  await move("s", 1, 10.55);
  for (const x of [4.85, 8.25]) {
    await move("a", 0, x);
    const button = page.getByRole("button", {
      name: "Review basket at checkout",
    });
    await expect(button).toBeVisible();
    if (x < 6) await button.click();
    else await page.keyboard.press("e");
    const receipt = page.getByRole("dialog");
    await expect(receipt).toContainText(x < 6 ? "Checkout 03" : "Checkout 04");
    await expect(receipt).toContainText("Green apples");
    await expect(receipt).toContainText("Subtotal ₹130");
    if (x > 6) {
      await page.waitForURL("**/checkout", { timeout: 15000 });
      await expect(page.getByText("Sign in to order")).toBeVisible();
      return;
    }
    await receipt.getByText("Continue shopping").click();
    await expect(receipt).not.toBeVisible();
  }
});

test("shop in the new spice row", async ({ page }) => {
  test.setTimeout(55000);
  const coord = async (axis) =>
    Number(
      (await page.locator(".vmMap path").getAttribute("transform")).match(
        /-?[\d.]+/g,
      )[axis],
    );
  await expect(page.locator(".vmMap")).toContainText("Spices");
  await page.keyboard.down("w");
  await expect
    .poll(() => coord(1), { timeout: 25000, intervals: [50] })
    .toBeLessThan(-8);
  await page.keyboard.up("w");
  await page.mouse.move(360, 300);
  await page.mouse.down();
  await page.mouse.move(674, 300, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.down("w");
  await expect
    .poll(() => coord(0), { timeout: 8000, intervals: [40] })
    .toBeGreaterThan(1.13);
  await page.keyboard.up("w");
  const picker = page.getByLabel("Choose a product");
  await expect(picker).toContainText("Turmeric");
  await picker.selectOption({ index: 0 });
  await page.getByRole("button", { name: /Inspect ·/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Turmeric");
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await expect(page.locator(".vmBasket")).toContainText("₹39");
});

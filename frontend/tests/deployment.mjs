import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

const base = "http://127.0.0.1:5199";
const get = (p) => fetch(base + p, { signal: AbortSignal.timeout(10000) });
const home = await get("/");
assert.equal(home.status, 200);
assert.match(
  home.headers.get("content-security-policy"),
  /frame-ancestors 'none'/,
);
assert.equal(home.headers.get("cache-control"), "no-cache");
const html = await home.text();
const js = html.match(/src="(\/assets\/[^"]+\.js)"/)[1];
assert.match((await get(js)).headers.get("cache-control"), /immutable/);
assert.equal((await get("/assets/missing.js")).status, 404);
for (const path of ["/api/admin/dashboard", "/api/driver/jobs", "/api/cart"]) {
  const res = await get(path);
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("cache-control"), "no-store");
}
const catalog = async () => {
  const res = await get("/api/products?size=12");
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.totalElements, 88);
  assert.equal(data.content.length, 12);
};
await catalog();
const times = [],
  start = performance.now();
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let i = 0; i < 20; i++) {
      const t = performance.now();
      await catalog();
      times.push(performance.now() - t);
    }
  }),
);
times.sort((a, b) => a - b);
console.log("120 catalog reads, 6 clients", {
  elapsed: performance.now() - start,
  median: times[59],
  p95: times[113],
  max: times[119],
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ baseURL: base });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 140));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await page.goto("/");
  await page.getByText("Enter Virtual Store").click();
  await expect(page.locator(".vmMap path")).toHaveAttribute(
    "transform",
    /translate/,
    { timeout: 20000 },
  );
  await page.getByText("Collect basket", { exact: true }).click();
  await expect(page.getByText(/Basket collected/)).toBeVisible();
  await page.goto("/products");
  await expect(page.locator("article")).toHaveCount(88);
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Admin login" }),
  ).toBeVisible();
  assert.deepEqual(errors, []);
  console.log(
    "PASS deployed store, basket, catalog, admin login, access and cache checks",
  );
} finally {
  await browser.close();
}

// Only the disposable compose project may exercise writes.
if (!/^vmcheck[a-f0-9]{32}$/.test(process.env.VM_TEST_STACK || ""))
  throw Error("Use deployment/rehearse.ps1");
let token;
async function request(method, path, status, body) {
  const res = await fetch(base + "/api" + path, {
    method,
    signal: AbortSignal.timeout(10000),
    headers: {
      "Content-Type": "application/json",
      Origin: base,
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
  });
  assert.equal(
    res.status,
    status,
    method + " " + path + " returned " + res.status,
  );
  return res.json();
}
const credentials = {
  email: "checkout@example.test",
  password: crypto.randomUUID(),
};
await request("POST", "/auth/register", 201, {
  ...credentials,
  fullName: "Deployment Test",
});
token = (await request("POST", "/auth/login", 200, credentials)).accessToken;
assert.ok(token);
await request("GET", "/admin/dashboard", 403);
const addr = await request("POST", "/addresses", 201, {
  label: "Home",
  recipient: "Deployment Test",
  phone: "9876543210",
  line1: "12 Test Road",
  city: "Pune",
  stateName: "Maharashtra",
  pinCode: "411001",
});
const item = (await request("GET", "/products?q=VM-000", 200)).content[0];
const stock = async () =>
  (await request("GET", "/inventory/" + item.id, 200)).stockQuantity;
const initial = await stock();
const cart = await request("PUT", "/cart/items/" + item.id, 200, {
  quantity: 1,
});
const order = { cartId: cart.id, version: cart.version, addressId: addr.id };
const result = await request("POST", "/orders", 201, order);
assert.equal(result.order.totalAmount, 160);
await request("POST", "/orders", 409, order);
assert.equal(await stock(), initial - 1);
await request("POST", "/orders/" + result.order.id + "/cancel", 200);
assert.equal(await stock(), initial);
console.log(
  "PASS restricted SQL user signup, login, role denial, COD, replay and stock restoration",
);

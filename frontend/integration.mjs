import { preview, createServer } from "vite";
import { spawn } from "node:child_process";
import { chromium, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const {
  VM_TEST_ORIGIN: origin,
  VM_TEST_DB_PORT: port,
  VM_MYSQL: mysql,
} = process.env;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.match(port, /^\d+$/);
const sql = (q) =>
  execFileSync(
    mysql,
    [
      "--no-defaults",
      "--protocol=tcp",
      "-h127.0.0.1",
      "-P" + port,
      "-uroot",
      "--get-server-public-key",
      "-N",
      "virtualmart_db",
      "-e",
      q,
    ],
    { encoding: "utf8" },
  ).trim();
assert.match(sql("SELECT @@datadir"), /vm-api-[0-9a-f]{32}/);
const root = fileURLToPath(new URL(".", import.meta.url));
const server = await preview({
  root,
  configFile: false,
  preview: {
    host: "127.0.0.1",
    port: Number(process.env.VM_PREVIEW_PORT),
    strictPort: true,
    proxy: { "/api": origin },
  },
});
const baseURL = "http://127.0.0.1:" + server.httpServer.address().port;
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  baseURL,
  viewport: { width: 1000, height: 650 },
});
const errors = [];
page.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
page.on("pageerror", (e) => {
  console.error(e.message);
  errors.push(e.message);
});
page.setDefaultTimeout(10000);
const click = async (name) =>
  page.getByText(name, { exact: true }).first().click();
const field = (label, value) =>
  page.getByLabel(label, { exact: true }).fill(value);
const email = "buyer@example.test",
  pass = randomBytes(20).toString("hex");
const cartQty =
  "SELECT COALESCE(SUM(ci.quantity),0) FROM carts c JOIN cart_items ci ON ci.cart_id=c.id JOIN users u ON u.id=c.user_id WHERE u.email='buyer@example.test' AND c.status='ACTIVE'";
const saved = async (n) => expect.poll(() => sql(cartQty)).toBe(String(n));
try {
  sql(
    "UPDATE products SET name='Orchard berries',price=118.50 WHERE sku='VM-000'",
  );
  await page.goto("/");
  await expect(page.locator(".categories a")).toHaveCount(12);
  await page
    .locator('nav a[href="/products"],footer a[href="/products"]')
    .last()
    .click();
  await expect(page.locator("article")).toHaveCount(88);
  await field("Search products", "orchard");
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByLabel("Add Orchard berries").click();
  await page.locator(".login").click();
  await click("Create account");
  await field("Full name", "Browser Buyer");
  await field("Email", email);
  await field("Password", pass);
  await click("Register");
  await page.waitForURL("**/profile");
  await saved(1);
  await field("Full name", "Updated Buyer");
  await field("Phone", "9123456789");
  await Promise.all([page.waitForEvent("load"), click("Save profile")]);
  assert.equal(
    sql("SELECT full_name FROM users WHERE email='buyer@example.test'"),
    "Updated Buyer",
  );
  await click("Sign out");
  await page.waitForURL(baseURL + "/");
  await page.locator(".login").click();
  await field("Email", email);
  await field("Password", pass);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/profile");
  await expect(page.getByLabel("Full name")).toHaveValue("Updated Buyer");
  console.log("PASS live catalog, guest merge, account update and login");
  // Move the berry SKU to the second slot to prove placement comes from SQL.
  const swap =
    "UPDATE product_shelf_positions p JOIN store_shelves s ON p.shelf_id=s.id JOIN products a ON a.sku='VM-000' JOIN products b ON b.sku='VM-022' SET p.product_id=IF(p.product_id=a.id,b.id,a.id) WHERE s.code='S-fruits' AND p.product_id IN(a.id,b.id)";
  sql(swap);
  await page.goto("/virtual-store");
  await page
    .getByText("Collect basket", { exact: true })
    .or(page.getByText(/Basket collected/))
    .first()
    .waitFor();
  await page.waitForTimeout(900);
  await page.screenshot({ path: root + "dist/integration-store.png" });
  await page.mouse.move(149, 324);
  await page.waitForTimeout(350);
  console.log("Hover:", await page.locator(".vmTarget").allTextContents());
  await page.mouse.click(149, 324);
  await expect(page.getByRole("dialog")).toContainText("Orchard berries");
  await page.getByRole("button", { name: /Add to Basket/ }).click();
  await saved(2);
  sql(swap);
  await page.waitForTimeout(850);
  await page.keyboard.press("b");
  await page.getByText("Open basket page").click();
  await expect(page.locator(".cartTotal")).toContainText("₹277");
  await click("Proceed to Checkout");
  await click("+ Add address");
  for (const [label, value] of Object.entries({
    "Address label": "Home",
    Recipient: "Browser Buyer",
    "Delivery phone": "9876543210",
    "Street address": "Test Road",
    City: "Pune",
    State: "Maharashtra",
    "PIN code": "411001",
  }))
    await field(label, value);
  await click("Save address");
  await expect(page.getByText("Place order")).toBeEnabled();
  assert.equal(
    sql("SELECT COUNT(*) FROM user_addresses WHERE city='Pune'"),
    "1",
  );
  await page.getByLabel(/Online payment/).check();
  await page.getByLabel("Demo result").selectOption("DECLINE");
  await click("Place demo order");
  await expect(page.getByRole("alert")).toContainText("Demo payment declined");
  assert.equal(sql("SELECT COUNT(*) FROM orders"), "0");
  await page.getByLabel("Cash on delivery").check();
  await click("Place order");
  await page.waitForURL("**/orders?placed=*");
  await expect(page.getByText("Order confirmed")).toBeVisible();
  await click("Track order");
  await expect(page.locator(".orderTrack")).toContainText("Test Road");
  await expect(page.locator(".orderTrack [aria-current]")).toContainText(
    "Order placed",
  );
  await click("View items");
  await expect(page.getByText(/Orchard berries/)).toBeVisible();
  assert.equal(
    sql(
      "SELECT CONCAT(o.status,':',o.total_amount,':',i.quantity,':',p.method) FROM orders o JOIN order_items i ON o.id=i.order_id JOIN payments p ON p.order_id=o.id",
    ),
    "PENDING:277.00:2:COD",
  );
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".vmInvoice")).toContainText("Test Road");
  await expect(page.locator(".vmInvoice")).toBeVisible();
  assert.ok((await page.pdf()).length > 1000);
  await page.emulateMedia({ media: "screen" });
  const stock = "SELECT stock_quantity FROM product_stock WHERE sku='VM-000'";
  assert.equal(sql(stock), "6");
  await saved(0);
  page.once("dialog", (dialog) => dialog.accept());
  await click("Cancel order");
  await page.waitForURL("**/orders");
  await expect(page.locator(".account").getByText(/CANCELLED/)).toBeVisible();
  await click("Track order");
  await expect(page.locator(".orderTrack")).toContainText("Order cancelled");
  assert.equal(sql(stock), "8");
  console.log(
    "PASS 3D selection, address, COD order, inventory, cancellation verified with SQL",
  );
  await page.route("**/api/products?*", (r) => r.abort());
  await page.goto("/products");
  await expect(page.getByRole("alert")).toContainText("Cannot reach");
  await page.unrouteAll();
  await click("Retry");
  await expect(page.locator("article")).toHaveCount(88);
  await page.getByLabel("Add Orchard berries").click();
  await saved(1);
  sql("UPDATE carts SET version=version+1 WHERE status='ACTIVE'");
  await page.getByLabel("Add Orchard berries").click();
  await expect(page.getByRole("alert")).toContainText("Reload");
  await saved(1);
  await click("Reload");
  await expect(page.getByLabel("Remove Orchard berries")).toBeVisible();
  await page.getByLabel("Remove Orchard berries").click();
  await saved(0);
  await page.route("**/api/products?*", (r) =>
    r.fulfill({ status: 503, json: {} }),
  );
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("unavailable");
  await page.unrouteAll();
  await page.route("**/api/products?*", (r) =>
    r.fulfill({ json: { content: [], totalPages: 0 } }),
  );
  await page.reload();
  await expect(page.getByText("No products here yet.")).toBeVisible();
  console.log(
    "PASS changed SQL slot, version conflict, reload, 503 and empty catalogue",
  );
  await page.goto("/admin");
  await expect(page.getByRole("alert")).toContainText("Access denied");
  const role =
    "SELECT u.id,r.id FROM users u CROSS JOIN roles r WHERE u.email='buyer@example.test' AND r.code='ADMIN'";
  sql("INSERT INTO user_roles(user_id,role_id) " + role);
  await page.evaluate(() => sessionStorage.removeItem("vm-token"));
  await page.reload();
  await expect(page.getByRole("heading", {name:"Admin login"})).toBeVisible();
  await field("Email", email);
  await field("Password", pass);
  await click("Sign in as admin");
  const tab = async (name) =>
    page.locator("aside").getByRole("button", { name, exact: true }).click();
  const save = async () => {
    await click("Save changes");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("status")).toBeVisible();
  };
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await tab("Categories");
  await click("Add category");
  await field("Category name", "Test department");
  await field("Slug", "test-department");
  await save();
  await tab("Products");
  await click("Add product");
  for (const [k, v] of Object.entries({
    "Product name": "Test roll",
    SKU: "Z-TEST",
    "Pack size": "1",
    "Selling price (₹)": "42",
    "List price (₹)": "50",
    Description: "Fresh",
    "Image URL · HTTPS or /path (optional)": "/store.png",
  }))
    await field(k, v);
  await page
    .locator("select[name=categoryId]")
    .selectOption({ label: "Test department" });
  await save();
  await page.getByRole("row").filter({hasText:"Z-TEST"}).getByRole("button",{name:"Edit"}).click();
  await field("Selling price (₹)", "41");
  await save();
  assert.equal(sql("SELECT price FROM products WHERE sku='Z-TEST'"), "41.00");
  await tab("Inventory");
  await field("Search", "Z-TEST");
  await click("Adjust stock");
  await field("Units to add (+) or remove (−)", "4");
  await save();
  assert.equal(
    sql("SELECT stock_quantity FROM product_stock WHERE sku='Z-TEST'"),
    "4",
  );
  await tab("Virtual store");
  await click("Assign product");
  await field("Slot", "18");
  await field("X · metres", "0");
  await save();
  assert.equal(
    sql(
      "SELECT COUNT(*) FROM product_shelf_positions s JOIN products p ON s.product_id=p.id WHERE p.sku='Z-TEST'",
    ),
    "1",
  );
  await field("Search", "Test roll");
  page.once("dialog", (d) => d.accept());
  await click("Unassign");
  await expect(page.locator(".adTable")).toContainText(
    "No records to display.",
  );
  await tab("Orders");
  await expect(page.locator(".adTable")).toContainText("Cancelled");
  await tab("Payments");
  await expect(page.locator(".adTable")).toContainText("VOID");
  await tab("Customers");
  await page.unrouteAll();
  await tab("Drivers");
  await field("Partner name", "Test courier");
  await field("Partner email", "courier@example.test");
  await field("Password", pass);
  await click("Create partner");
  await expect(page.getByText(/Test courier/)).toBeVisible();
  const buyerToken = await page.evaluate(() =>
    sessionStorage.getItem("vm-token"),
  );
  const headers = { Authorization: "Bearer " + buyerToken };
  const productId = Number(sql("SELECT id FROM products WHERE sku='VM-047'"));
  const addressId = Number(
    sql("SELECT id FROM user_addresses WHERE city='Pune' LIMIT 1"),
  );
  const cart = await (
    await page.request.put("/api/cart/items/" + productId, {
      headers,
      data: { quantity: 1 },
    })
  ).json();
  const response = await page.request.post("/api/orders", {
    headers,
    data: { cartId: cart.id, version: cart.version, addressId },
  });
  assert.equal(response.status(), 201);
  const purchase = (await response.json()).order;
  await click("Refresh");
  await tab("Orders");
  async function action(name) {
    page.once("dialog", (d) => d.accept());
    await click(name);
  }
  await action("Mark Confirmed");

  const driver = page.getByLabel("Partner for " + purchase.orderNumber);
  page.once("dialog", (d) => d.accept());
  await driver.selectOption({ index: 1 });
  await expect(driver).not.toHaveValue("");
  await action("Mark Packed");
  await expect(driver).not.toHaveValue("");
  await action("Mark Shipped");
  await expect(page.getByText("Awaiting customer code")).toBeVisible();
  const rider = await browser.newPage({
    baseURL,
    geolocation: { latitude: 12.99, longitude: 77.55 },
    permissions: ["geolocation"],
  });
  await rider.goto("/delivery");
  await rider.getByLabel("Email").fill("courier@example.test");
  await rider.getByLabel("Password").fill(pass);
  await rider.getByText("Partner sign in").click();
  await rider.getByText("Share my location").click();
  const customer = await browser.newPage({ baseURL });
  await customer.addInitScript(
    (t) => sessionStorage.setItem("vm-token", t),
    buyerToken,
  );
  await customer.goto("/orders");
  await customer
    .locator(".panel")
    .filter({ hasText: purchase.orderNumber })
    .getByText("Track order")
    .click();
  await expect(customer.getByText(/Last reported/)).toBeVisible({
    timeout: 15000,
  });
  await customer.route("https://www.openstreetmap.org/**", (r) =>
    r.fulfill({ status: 200, body: "Test map" }),
  );
  await customer.getByText("Show location on OpenStreetMap").click();
  await expect(customer.locator("iframe")).toHaveAttribute(
    "src",
    /12.99,77.55/,
  );
  await customer.getByText("Get delivery code").click();
  await rider
    .getByLabel("Customer delivery code")
    .fill(await customer.locator(".vmProof").innerText());
  await rider.getByText("Confirm delivery").click();
  await expect(rider.getByText("Delivery confirmed.")).toBeVisible();
  await expect(customer.locator(".orderTrack [aria-current]")).toHaveText(
    "Delivered",
    { timeout: 15000 },
  );
  await expect(customer.locator(".vmNotices")).toContainText("DELIVERED", {
    timeout: 12000,
  });
  await customer.close();
  await rider.close();
  await tab("Analytics");
  const downloading = page.waitForEvent("download");
  await click("Download sales CSV");
  assert.match((await downloading).suggestedFilename(), /VirtualMart-sales/);
  console.log(
    "PASS partner provisioning, GPS coordinates with mocked map tiles, code handoff, customer notification and CSV",
  );

  await page.setViewportSize({ width: 375, height: 710 });
  for (const section of [
    "Overview",
    "Products",
    "Virtual store",
    "Orders",
    "Analytics",
  ]) {
    await tab(section);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      section,
    );
  }
  console.log(
    "PASS admin access, categories, product create/edit, stock, shelf, orders, payments, charts and mobile overflow",
  );
  // Restore the seed catalogue before the API suite checks its exact counts.
  sql(
    "START TRANSACTION; DELETE it FROM inventory_transactions it JOIN products p ON p.id=it.product_id WHERE p.sku='Z-TEST'; DELETE FROM products WHERE sku='Z-TEST'; DELETE FROM categories WHERE slug='test-department'; COMMIT;",
  );
  sql(
    "DELETE ur FROM user_roles ur JOIN users u ON u.id=ur.user_id JOIN roles r ON r.id=ur.role_id WHERE u.email='buyer@example.test' AND r.code='ADMIN'",
  );
  assert.deepEqual(errors, []);
  console.log("PASS connection recovery");
  const {journey}=await import("./tests/journey.mjs");
  await journey(browser,baseURL);
  assert.equal(sql(`SELECT COUNT(*) FROM orders o WHERE
    NOT EXISTS (SELECT 1 FROM order_items i WHERE i.order_id=o.id)
    OR o.total_amount <> o.delivery_fee + (SELECT SUM(i.unit_price*i.quantity) FROM order_items i WHERE i.order_id=o.id)
    OR NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.amount=o.total_amount)`), "0");
  console.log("PASS SQL order lines, delivery and payment amounts reconcile");
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(0, 480));
  throw e;
} finally {
  await browser.close();
  await server.close();
  sql("UPDATE products SET name='Strawberries',price=120 WHERE sku='VM-000'");
}
if (process.env.VM_REGRESSION === "1") {
  const dev = await createServer({
    root,
    configFile: false,
    cacheDir: root + "node_modules/.vm-check",
    server: {
      host: "127.0.0.1",
      strictPort: true,
      port: Number(process.env.VM_PREVIEW_PORT),
      proxy: { "/api": origin },
    },
  });
  try {
    await dev.listen();
    const run = spawn(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        "--workers=1",
        "--output",
        "dist/regression",
        "--reporter=line",
      ],
      {
        cwd: root,
        env: { ...process.env, STORE_URL: baseURL },
        stdio: "inherit",
        windowsHide: true,
      },
    );
    const code = await new Promise((resolve, reject) => {
      run.once("error", reject);
      run.once("exit", resolve);
    });
    assert.equal(code, 0);
  } finally {
    await dev.close();
  }
}

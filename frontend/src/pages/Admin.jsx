import { downloadReport, PartnerList, Assignment } from "./Fulfillment";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  ShoppingBag,
  Tags,
  Boxes,
  Users,
  Truck,
  Wallet,
  ChartColumn,
  Store,
  RefreshCw,
  LogOut,
  Plus,
  ArrowUpRight,
} from "lucide-react";
import { api, token, logout } from "../api/client";
import { money } from "../features/basket/cart";
import "./admin.css";

const tabs = {
  Overview: LayoutDashboard,
  Products: ShoppingBag,
  Categories: Tags,
  Inventory: Boxes,
  Customers: Users,
  Orders: Truck,
  Drivers: Truck,
  Payments: Wallet,
  Analytics: ChartColumn,
  "Virtual store": Store,
};
const next = {
  PENDING: "CONFIRMED",
  PAID: "CONFIRMED",
  CONFIRMED: "PACKED",
  PACKED: "SHIPPED",
  SHIPPED: "DELIVERED",
};
const label = (s) => s[0] + s.slice(1).toLowerCase();
const date = (s) =>
  new Date(s).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
const byId = (list, id) => list.find((x) => x.id === Number(id));
const numberFields = new Set([
  "price",
  "mrp",
  "categoryId",
  "shelfId",
  "productId",
  "localX",
  "localY",
  "localZ",
  "facings",
  "yawDegrees",
  "slotNumber",
  "delta",
]);
const fields = {
  Products: {
    name: "Product name",
    sku: "SKU",
    categoryId: "Category",
    packSize: "Pack size",
    price: "Selling price (₹)",
    mrp: "List price (₹)",
    description: "Description",
    imageUri: "Image URL · HTTPS or /path (optional)",
    active: "Listed for sale",
  },
  Categories: {
    name: "Category name",
    slug: "Slug",
    description: "Description",
  },
  Inventory: { delta: "Units to add (+) or remove (−)" },
  "Virtual store": {
    productId: "Product",
    aisle: "Aisle",
    shelfId: "Shelf",
    slotNumber: "Slot",
    localX: "X · metres",
    localY: "Y · height",
    localZ: "Z · depth",
    yawDegrees: "Rotation °",
    facings: "Facings",
  },
};
function Editor({ tab, row, data, close, save, error, busy }) {
  const ref = useRef();
  const [aisle, select] = useState(
    byId(data.shelves, row.shelfId)?.aisleId || data.aisles[0]?.id,
  );
  const shelves = data.shelves.filter((s) => s.aisleId === Number(aisle));
  const options = {
    categoryId: data.categories,
    aisle: data.aisles,
    productId: data.products.filter((p) => p.active),
    shelfId: shelves,
  };
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  function submit(e) {
    e.preventDefault();
    const values = { id: row.id };
    const form = new FormData(e.currentTarget);
    for (const key of Object.keys(fields[tab])) {
      if (key === "aisle") continue;
      const value = form.get(key);
      values[key] =
        key === "active"
          ? !!value
          : numberFields.has(key)
            ? Number(value)
            : value.trim();
    }
    if (tab === "Inventory")
      return save(() =>
        api.post("/inventory/" + row.id + "/adjustments", {
          delta: values.delta,
          requestId: row.requestId,
        }),
      );
    if (
      tab === "Products" &&
      row.active &&
      !values.active &&
      !confirm("Deactivate this product and remove it from active baskets?")
    )
      return;
    save(() =>
      api.post(
        "/admin/" + (tab === "Virtual store" ? "positions" : tab.toLowerCase()),
        values,
      ),
    );
  }
  return (
    <dialog ref={ref} onCancel={close} aria-label={tab + " editor"}>
      <form onSubmit={submit}>
        <h2>
          {tab === "Inventory"
            ? row.name + " · " + row.stock + " in stock"
            : (row.id ? "Edit " : "New ") + tab.toLowerCase()}
        </h2>
        <div className="adFields">
          {Object.entries(fields[tab]).map(([k, title]) => (
            <label key={k}>
              {title}
              {options[k] ? (
                <select
                  name={k}
                  key={k === "shelfId" ? aisle : k}
                  required
                  defaultValue={k === "aisle" ? aisle : row[k]}
                  onChange={
                    k === "aisle" ? (e) => select(e.target.value) : undefined
                  }
                >
                  {options[k].map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name || o.code}
                      {o.sku ? " · " + o.sku : ""}
                      {o.widthM
                        ? " · " + o.widthM + " × " + o.depthM + " m"
                        : ""}
                    </option>
                  ))}
                </select>
              ) : k === "active" ? (
                <input
                  type="checkbox"
                  name={k}
                  defaultChecked={row.active ?? true}
                />
              ) : (
                <input
                  required={
                    k !== "imageUri" &&
                    !(k === "description" && tab === "Categories")
                  }
                  type={numberFields.has(k) ? "number" : "text"}
                  step={
                    ["price", "mrp"].includes(k)
                      ? ".01"
                      : k.startsWith("local")
                        ? ".0001"
                        : 1
                  }
                  name={k}
                  defaultValue={
                    row[k] ??
                    { facings: 1, localY: 1.15, yawDegrees: 0, localZ: 0 }[k] ??
                    ""
                  }
                />
              )}
            </label>
          ))}
        </div>
        {tab === "Virtual store" && (
          <p>
            Use shelf-local coordinates. X and Z start at the centre. Choose an
            unused slot and height between 0.18 and 2.1 m.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="adActions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            Save changes
          </button>
        </div>
      </form>
    </dialog>
  );
}
function Table({ columns, rows }) {
  return (
    <div className="adTable">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, ...cells]) => (
            <tr key={id}>
              {cells.map((v, i) => (
                <td key={i}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No records to display.</p>}
    </div>
  );
}
function Bars({ title, values, format = String }) {
  const max = Math.max(1, ...values.map((v) => v[1]));
  return (
    <section className="adCard">
      <h2>{title}</h2>
      {values.length ? (
        values.map(([key, n]) => (
          <div className="adBar" key={key}>
            <span>{key}</span>
            <b>{format(n)}</b>
            <div>
              <div style={{ width: (n / max) * 100 + "%" }} />
            </div>
          </div>
        ))
      ) : (
        <p>No qualifying orders yet.</p>
      )}
    </section>
  );
}
function Report({ data, go, overview }) {
  const paid = new Map(),
    popular = new Map(),
    counts = new Map();
  const eligible = new Set();
  for (const o of data.orders) {
    counts.set(o.status, (counts.get(o.status) || 0) + 1);
    if (!["CANCELLED", "REFUNDED"].includes(o.status)) eligible.add(o.id);
  }
  for (const p of data.payments)
    if (
      p.status === "SUCCESS" &&
      p.method !== "DEMO_ONLINE" &&
      eligible.has(p.orderId)
    ) {
      const day = date(p.paid || p.created);
      paid.set(day, (paid.get(day) || 0) + Math.round(p.amount * 100));
    }
  for (const l of data.lines)
    if (eligible.has(l.orderId))
      popular.set(l.name, (popular.get(l.name) || 0) + l.quantity);
  const low = data.products.filter((p) => p.active && p.stock <= 5);
  return (
    <>
      <div className="adStats">
        {[
          ["Total revenue", money(data.revenue), "Payments"],
          ["Total orders", data.orders.length, "Orders"],
          ["Customers", data.customers.length, "Customers"],
          ["Low stock · ≤ 5", low.length, "Inventory"],
        ].map(([title, value, page]) => (
          <button key={title} onClick={() => go(page)}>
            {title}
            <ArrowUpRight size={17} />
            <strong>{value}</strong>
          </button>
        ))}
      </div>
      <p>
        Revenue includes collected payments only. Demo payments are excluded.
      </p>
      <div className="adCharts">
        <Bars
          title="Sales by payment date"
          values={[...paid]
            .sort((a, b) => Date.parse(b[0]) - Date.parse(a[0]))
            .slice(0, 10)
            .map(([k, v]) => [k, v / 100])}
          format={money}
        />
        <Bars
          title="Top products · units ordered"
          values={[...popular].sort((a, b) => b[1] - a[1]).slice(0, 6)}
        />
        <Bars title="Orders by status" values={[...counts]} />
      </div>
      {overview && (
        <>
          <h2>Recent transactions</h2>
          <Payments rows={data.payments.slice(0, 5)} />
          <h2>Low stock</h2>
          <Table
            columns={["Product", "SKU", "Units available"]}
            rows={low.map((p) => [p.id, p.name, p.sku, p.stock])}
          />
        </>
      )}
    </>
  );
}
function Payments({ rows }) {
  return (
    <Table
      columns={[
        "Order",
        "Method",
        "Status",
        "Amount",
        "Created",
        "Payment reference",
      ]}
      rows={rows.map((p) => [
        p.id,
        p.number,
        p.method === "DEMO_ONLINE" ? "Online · Demo" : p.method,
        p.status,
        money(p.amount),
        date(p.created),
        p.reference || "—",
      ])}
    />
  );
}
function AdminForm({ managed = false, close }) {
  const [key] = useState(
    () => new URLSearchParams(location.hash.slice(1)).get("setup") || "",
  );
  const [create, mode] = useState(managed || !!key);
  const [email, setEmail] = useState("");
  const [error, fail] = useState("");
  const [working, setWorking] = useState(false);
  const [done, success] = useState(false);
  useEffect(() => {
    if (key) history.replaceState(null, "", location.pathname);
  }, [key]);
  async function submit(e) {
    e.preventDefault();
    const { email, password, fullName, repeat, code } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    if (create && password !== repeat)
      return fail("The passwords do not match.");
    setWorking(true);
    fail("");
    try {
      if (create) {
        await api.post(
          "/auth/admin-setup",
          { email, password, fullName },
          managed
            ? {}
            : {
                anonymous: true,
                headers: { "X-Admin-Setup": key || code.trim() },
              },
        );
        if (managed) return close(true);
        setEmail(email);
        success(true);
        mode(false);
      } else {
        const { accessToken } = await api.post(
          "/auth/login",
          { email, password },
          { anonymous: true },
        );
        await api.get("/admin/dashboard", {
          anonymous: true,
          headers: { Authorization: "Bearer " + accessToken },
        });
        sessionStorage.setItem("vm-token", accessToken);
        location.replace("/admin");
      }
    } catch (e) {
      fail(e.message);
    } finally {
      setWorking(false);
    }
  }
  return (
    <div className="ad adLogin">
      <form className="adCard" onSubmit={submit} key={String(create)}>
        <Store />
        <h1>{create ? "Create admin account" : "Admin login"}</h1>
        {done && (
          <p role="status">Account created. Sign in with your new password.</p>
        )}
        {error && <p role="alert">{error}</p>}
        {create && (
          <>
            <label>
              Full name
              <input
                name="fullName"
                required
                maxLength={150}
                autoComplete="name"
              />
            </label>
            {!managed && !key && (
              <>
                <p>
                  First administrator? Open your private setup shortcut or enter
                  the setup key. If an admin already exists, ask them to create
                  your account.
                </p>
                <label>
                  Setup key
                  <input
                    type="password"
                    autoComplete="off"
                    name="code"
                    required
                  />
                </label>
              </>
            )}
          </>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="username"
            defaultValue={email}
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            required
            autoComplete={create ? "new-password" : "current-password"}
            minLength={create ? 10 : 1}
            maxLength={72}
            placeholder={create ? "At least 10 characters" : ""}
          />
        </label>
        {create && (
          <label>
            Confirm password
            <input
              name="repeat"
              type="password"
              autoComplete="new-password"
              required
            />
          </label>
        )}
        <button className="primary" disabled={working}>
          {working
            ? "Please wait…"
            : create
              ? "Create admin account"
              : "Sign in as admin"}
        </button>
        <button
          type="button"
          disabled={working}
          onClick={() => {
            if (managed) return close(false);
            fail("");
            success(false);
            mode(!create);
          }}
        >
          {managed ? "Cancel" : create ? "Admin login" : "Create admin account"}
        </button>
        {!managed && <a href="/">Return to shop</a>}
      </form>
    </div>
  );
}
export default function Admin() {
  const [adding, addAdmin] = useState(false);
  const [data, set] = useState(null),
    [tab, choose] = useState("Overview"),
    [query, search] = useState(""),
    [row, edit] = useState(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [notice, say] = useState("");
  function go(t) {
    choose(t);
    search("");
    say("");
    fail("");
    window.scrollTo(0, 0);
  }
  async function load(operation) {
    if (busy) return;
    wait(true);
    fail("");
    say("");
    try {
      if (operation) {
        await operation();
        edit(null);
        say("Changes saved.");
      }
      set(await api.get("/admin/dashboard"));
    } catch (e) {
      if (e.status === 403) set(null);
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (token()) load();
  }, []);
  if (!data)
    return (
      <>
        {error && <p role="alert">{error}</p>}
        <AdminForm />
      </>
    );
  if (adding)
    return (
      <AdminForm
        managed
        close={(created) => {
          addAdmin(false);
          if (created) say("Admin account created.");
        }}
      />
    );
  const matches = (list) =>
    list.filter((r) =>
      Object.values(r)
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  const editButton = (r, text = "Edit") => (
    <button
      onClick={() => {
        fail("");
        edit(r);
      }}
    >
      {text}
    </button>
  );
  function act(title, fn, prompt = title + "?") {
    return (
      <button disabled={busy} onClick={() => confirm(prompt) && load(fn)}>
        {title}
      </button>
    );
  }
  function orderActions(o) {
    const route = "/admin/orders/" + o.id;
    const change = (status) =>
      act(
        status === "CANCELLED" ? "Cancel order" : "Mark " + label(status),
        () => api.put(route + "/status", { status }),
      );
    return (
      <div className="adActions">
        {["CONFIRMED", "PACKED", "SHIPPED"].includes(o.status) && (
          <Assignment
            order={o}
            drivers={Array.isArray(data.drivers) ? data.drivers : []}
            load={load}
            busy={busy}
          />
        )}
        {o.status === "SHIPPED" && o.driverId ? (
          <small>Awaiting customer code</small>
        ) : (
          next[o.status] && change(next[o.status])
        )}
        {o.status === "PENDING" && change("CANCELLED")}
        {o.status === "DELIVERED" &&
          data.payments.some(
            (p) =>
              p.orderId === o.id &&
              p.method === "COD" &&
              p.status === "PENDING",
          ) &&
          act(
            "Record cash",
            () => api.post(route + "/collect"),
            "Confirm receipt of " + money(o.amount) + " in cash?",
          )}
      </div>
    );
  }
  function content() {
    switch (tab) {
      case "Overview":
      case "Analytics":
        return <Report data={data} go={go} overview={tab === "Overview"} />;
      case "Products":
        return (
          <Table
            columns={[
              "Product",
              "SKU",
              "Category",
              "Price",
              "Stock",
              "Status",
              "Action",
            ]}
            rows={matches(data.products).map((p) => [
              p.id,
              p.name,
              p.sku,
              byId(data.categories, p.categoryId)?.name,
              money(p.price),
              p.stock,
              p.active ? "Active" : "Inactive",
              editButton(p),
            ])}
          />
        );
      case "Categories":
        return (
          <Table
            columns={["Category", "Slug", "Description", "Products", "Action"]}
            rows={matches(data.categories).map((c) => [
              c.id,
              c.name,
              c.slug,
              c.description,
              data.products.filter((p) => p.categoryId === c.id).length,
              editButton(c),
            ])}
          />
        );
      case "Inventory":
        return (
          <Table
            columns={["Product", "SKU", "Stock", "Availability", "Action"]}
            rows={matches(data.products)
              .sort((a, b) => a.stock - b.stock)
              .map((p) => [
                p.id,
                p.name,
                p.sku,
                p.stock,
                !p.active
                  ? "Inactive"
                  : !p.stock
                    ? "Out of stock"
                    : p.stock <= 5
                      ? "Low"
                      : "Available",
                p.active && (
                  <button
                    onClick={() =>
                      edit({ ...p, requestId: crypto.randomUUID() })
                    }
                  >
                    Adjust stock
                  </button>
                ),
              ])}
          />
        );
      case "Drivers":
        if (!Array.isArray(data.drivers)) {
          return (
            <section className="adCard" role="alert">
              <h2>Driver list unavailable</h2>
              <p>Click Refresh to try again. If this continues, open the updated admin dashboard and sign in again.</p>
              {["localhost", "127.0.0.1"].includes(location.hostname) && location.port !== "5177" && (
                <a href="http://127.0.0.1:5177/admin">Open updated dashboard</a>
              )}
            </section>
          );
        }
        return (
          <PartnerList
            load={load}
            drivers={matches(data.drivers)}
            busy={busy}
          />
        );
      case "Customers":
        return (
          <Table
            columns={["Customer", "Email", "Orders", "Access", "Action"]}
            rows={matches(data.customers).map((c) => [
              c.id,
              c.name,
              c.email,
              c.orderCount,
              c.enabled ? "Enabled" : "Suspended",
              act(c.enabled ? "Suspend" : "Restore", () =>
                api.post("/admin/customers", { id: c.id, enabled: !c.enabled }),
              ),
            ])}
          />
        );
      case "Orders":
        return (
          <Table
            columns={[
              "Order & delivery",
              "Date",
              "Amount",
              "Status",
              "Actions",
            ]}
            rows={matches(data.orders).map((o) => [
              o.id,
              <details>
                <summary>
                  {o.recipient} · {o.number}
                </summary>
                <p>
                  {o.phone} · {o.address}
                </p>
                {data.lines
                  .filter((l) => l.orderId === o.id)
                  .map((l) => (
                    <p key={l.productId}>
                      {l.quantity} × {l.name} · {l.packSize} · {money(l.price)}{" "}
                      each
                    </p>
                  ))}
              </details>,
              date(o.created),
              money(o.amount),
              label(o.status),
              orderActions(o),
            ])}
          />
        );
      case "Payments":
        return <Payments rows={matches(data.payments)} />;
      case "Virtual store":
        return (
          <Table
            columns={[
              "Product",
              "Aisle",
              "Shelf",
              "Slot",
              "X / Y / Z (m)",
              "Actions",
            ]}
            rows={matches(
              data.positions.map((p) => ({
                ...p,
                name: byId(data.products, p.productId)?.name,
                shelf: byId(data.shelves, p.shelfId)?.code,
                aisleName: byId(
                  data.aisles,
                  byId(data.shelves, p.shelfId)?.aisleId,
                )?.name,
              })),
            ).map((p) => [
              p.id,
              p.name,
              p.aisleName,
              p.shelf,
              p.slotNumber,
              [p.localX, p.localY, p.localZ].join(" / "),
              <div className="adActions">
                {editButton(p)}
                {act("Unassign", () => api.delete("/admin/positions/" + p.id))}
              </div>,
            ])}
          />
        );
    }
  }
  return (
    <div className="ad adShell">
      <aside>
        <h2>
          <Store /> VirtualMart
        </h2>
        <small>ADMINISTRATION</small>
        <div>
          {Object.entries(tabs).map(([t, Icon]) => (
            <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
              <Icon size={18} />
              {t}
            </button>
          ))}
        </div>
        <a href="/">View shop ↗</a>
        <button onClick={() => logout()}>
          <LogOut size={18} />
          Sign out
        </button>
      </aside>
      <div className="adBody">
        <div className="adHeading">
          <h1>{tab}</h1>
          {["Overview", "Analytics", "Payments"].includes(tab) && (
            <button className="primary" onClick={() => downloadReport(data)}>
              Download sales CSV
            </button>
          )}
          <button onClick={() => load()} disabled={busy}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
        {error && !row && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {!["Overview", "Analytics"].includes(tab) && (
          <div className="adHeading">
            <input
              type="search"
              aria-label="Search"
              placeholder={"Search " + tab.toLowerCase()}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {fields[tab] && tab !== "Inventory" && (
              <button
                className="primary"
                onClick={() => {
                  fail("");
                  edit({});
                }}
              >
                <Plus size={18} />
                {tab === "Virtual store"
                  ? "Assign product"
                  : "Add " +
                    tab
                      .toLowerCase()
                      .slice(0, -1)
                      .replace("categorie", "category")}
              </button>
            )}
          </div>
        )}
        {content()}
      </div>
      {row && (
        <Editor
          {...{ tab, row, data, error, busy }}
          close={() => {
            edit(null);
            fail("");
          }}
          save={load}
        />
      )}
    </div>
  );
}

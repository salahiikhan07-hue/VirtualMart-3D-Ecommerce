import Tracking from "./Tracking";
import "./checkout.css";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useBasket } from "../BasketContext";
import { api, authenticate, logout } from "../api/client";
import { money } from "../features/basket/cart";

function useTask() {
  const [error, fail] = useState(""),
    [working, set] = useState(false);
  async function run(fn) {
    if (working) return;
    set(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      set(false);
    }
  }
  return {
    run,
    working,
    alert: error ? (
      <p role="alert">{error}</p>
    ) : working ? (
      <p role="status">Please wait…</p>
    ) : null,
  };
}
function useList(path) {
  const [data, set] = useState(null),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    api
      .get(path)
      .then((rows) => {
        if (live) set(rows);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [path]);
  return [
    data,
    set,
    error ? (
      <p role="alert">
        {error} <button onClick={() => location.reload()}>Retry</button>
      </p>
    ) : data === null ? (
      <p>Loading…</p>
    ) : null,
  ];
}
function Field({ name, label, ...props }) {
  return (
    <label>
      {label}
      <input name={name} required {...props} />
    </label>
  );
}
function Login({ orders }) {
  const [register, toggle] = useState(false);
  const { items, basket } = useBasket();
  const { run, working, alert } = useTask();
  const params = new URLSearchParams(useLocation().search);
  function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      await authenticate(register, form, items, basket);
      location.replace(
        orders
          ? "/orders"
          : params.get("next") === "checkout"
            ? "/checkout"
            : "/profile",
      );
    });
  }
  return (
    <form onSubmit={submit} className="panel">
      <h2>{register ? "Create account" : "Sign in"}</h2>
      {params.has("expired") && <p>Your session expired. Sign in again.</p>}
      {register && <Field name="fullName" label="Full name" maxLength={150} />}
      <Field name="email" type="email" label="Email" autoComplete="email" />
      <Field
        name="password"
        label="Password"
        type="password"
        minLength={register ? 10 : 1}
        maxLength={72}
        autoComplete={register ? "new-password" : "current-password"}
      />
      {register && <small>Use at least 10 characters.</small>}
      {alert}
      <button disabled={working} className="btn">
        {register ? "Register" : "Sign in"}
      </button>
      <button
        disabled={working}
        type="button"
        onClick={() => toggle(!register)}
      >
        {register ? "Already registered? Sign in" : "Create account"}
      </button>
    </form>
  );
}
function Profile() {
  const { user, pending } = useBasket();

  const { run, working, alert } = useTask();
  return (
    <>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          run(async () => {
            await api.put("/auth/me", { ...data, phone: data.phone || null });
            location.reload();
          });
        }}
      >
        <h2>My profile</h2>
        <p>{user.email}</p>
        <Field
          label="Full name"
          name="fullName"
          defaultValue={user.fullName}
          maxLength={150}
        />
        <Field
          label="Phone"
          name="phone"
          defaultValue={user.phone || ""}
          required={false}
          type="tel"
        />
        {alert}
        <button className="btn" disabled={working || pending}>
          Save profile
        </button>
        <Link to="/orders">My orders</Link>
        <button type="button" disabled={pending} onClick={() => logout()}>
          Sign out
        </button>
      </form>
      <Addresses />
    </>
  );
}
function Addresses({ choose, selected }) {
  const [rows, set, state] = useList("/addresses"),
    { run, working, alert } = useTask();
  const [edit, open] = useState(null);
  if (state) return state;
  function save(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      const saved = edit.id
        ? await api.put("/addresses/" + edit.id, body)
        : await api.post("/addresses", body);
      set([...rows.filter((a) => a.id !== saved.id), saved]);
      choose?.(saved.id);
      open(null);
    });
  }
  return (
    <div className="panel">
      <h3>Delivery addresses</h3>
      {!rows.length && <p>Add an address for delivery.</p>}
      {rows.map((a) => (
        <div key={a.id} className="address">
          <label>
            {choose && (
              <input
                type="radio"
                name="delivery"
                checked={selected === a.id}
                onChange={() => choose(a.id)}
              />
            )}
            {a.label} · {a.recipient}
          </label>
          <p>
            {[a.line1, a.line2, a.city, a.stateName, a.pinCode]
              .filter(Boolean)
              .join(", ")}
          </p>
          <button disabled={working} onClick={() => open(a)}>
            Edit address
          </button>
          {!choose && (
            <button
              disabled={working}
              onClick={() =>
                run(async () => {
                  await api.delete("/addresses/" + a.id);
                  set(rows.filter((r) => r.id !== a.id));
                  open(null);
                })
              }
            >
              Delete address
            </button>
          )}
        </div>
      ))}
      {alert}
      {edit ? (
        <form key={edit.id || "new"} onSubmit={save}>
          {Object.entries({
            label: "Address label",
            recipient: "Recipient",
            phone: "Delivery phone",
            line1: "Street address",
            line2: "Landmark (optional)",
            city: "City",
            stateName: "State",
            pinCode: "PIN code",
          }).map(([name, label]) => (
            <Field
              key={name}
              name={name}
              label={label}
              defaultValue={edit[name] || ""}
              required={name !== "line2"}
              pattern={
                name === "pinCode"
                  ? "[1-9][0-9]{5}"
                  : name === "phone"
                    ? "[+]?[0-9]{10,15}"
                    : undefined
              }
            />
          ))}
          <button disabled={working} className="btn">
            Save address
          </button>
          <button type="button" onClick={() => open(null)}>
            Cancel
          </button>
        </form>
      ) : (
        <button onClick={() => open({})}>+ Add address</button>
      )}
    </div>
  );
}
export function Checkout() {
  const { user, pending, server, payable } = useBasket();
  const [demo, setDemo] = useState(false);
  const [result, setResult] = useState("APPROVE");
  const [addressId, choose] = useState(null);
  const { run, alert, working } = useTask();
  if (!user)
    return (
      <Link className="btn" to="/login?next=checkout">
        Sign in to order
      </Link>
    );
  return (
    <>
      <section className="buyer">
        <h3>Customer</h3>
        {user.fullName}
        <br />
        {user.email}
        {user.phone && <div>{user.phone}</div>}
      </section>
      <Addresses choose={choose} selected={addressId} />
      <fieldset className="payChoice" disabled={working}>
        <legend>Payment method</legend>
        <label>
          <input
            type="radio"
            name="payment"
            checked={!demo}
            onChange={() => setDemo(false)}
          />
          Cash on delivery
        </label>
        <label>
          <input
            type="radio"
            name="payment"
            checked={demo}
            onChange={() => setDemo(true)}
          />
          Online payment · Demo only
        </label>
        {demo && (
          <>
            <small>
              This demonstration places a store order but moves no money. Never
              enter bank details.
            </small>
            <label>
              Demo result
              <select
                value={result}
                onChange={(e) => setResult(e.target.value)}
              >
                <option value="APPROVE">Approve</option>
                <option value="DECLINE">Decline</option>
              </select>
            </label>
          </>
        )}
      </fieldset>
      <strong>Payable {money(payable)}</strong>
      {!addressId && <p>Select or add a delivery address to continue.</p>}
      {alert}
      <button
        className="btn"
        disabled={!addressId || working || pending || !server?.id}
        onClick={() =>
          run(async () => {
            const { order } = await api.post("/orders", {
              addressId,
              cartId: server.id,
              version: server.version,
              expectedTotal: payable,
              paymentMethod: demo ? "DEMO_ONLINE" : "COD",
              demoOutcome: demo ? result : undefined,
            });
            location.replace("/orders?placed=" + order.id);
          })
        }
      >
        {demo ? "Place demo order" : "Place order"}
      </button>
    </>
  );
}
function Invoice({ detail: { order: o, items, receipt: r } }) {
  return (
    <section className="vmInvoice">
      <h3>VirtualMart · Invoice</h3>
      <p>
        {o.orderNumber} ·{" "}
        {new Date(o.createdAt + "Z").toLocaleDateString("en-IN")} · {o.status}
      </p>
      <p>
        {r.recipient} · {r.deliveryPhone}
        <br />
        {r.deliveryAddress}
      </p>
      <p>
        {r.method === "DEMO_ONLINE"
          ? "Demo online payment · No money transferred"
          : r.method === "COD"
            ? "Cash on delivery"
            : r.method}{" "}
        · {r.paymentStatus}
      </p>
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>Qty × price</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.productId}>
              <td>
                {i.productName} · {i.packSize}
              </td>
              <td>
                {i.quantity} × {money(i.unitPrice)}
              </td>
              <td>{money(i.quantity * i.unitPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        List price {money(o.subtotal)} · Discount −{money(o.discount)} ·
        Delivery {money(o.deliveryFee)}
      </p>
      <strong>Total {money(o.totalAmount)}</strong>
      <button onClick={() => window.print()}>Print invoice / Save PDF</button>
    </section>
  );
}
function History() {
  const [tracking, track] = useState(null);
  const [orders, setOrders, state] = useList("/orders");
  useEffect(() => {
    let live = true;
    function sync() {
      api
        .get("/orders")
        .then((rows) => {
          if (live) setOrders(rows);
        })
        .catch(() => {});
    }
    window.addEventListener("vm-orders", sync);
    return () => {
      live = false;
      window.removeEventListener("vm-orders", sync);
    };
  }, [setOrders]);
  const [detail, show] = useState(null);
  const { run, alert, working } = useTask();
  const placed = Number(
    new URLSearchParams(useLocation().search).get("placed"),
  );
  return (
    <>
      <h2>My orders</h2>
      {state}
      {alert}
      {orders?.length === 0 && <p>No orders yet.</p>}
      {orders?.map((o) => (
        <div className="panel" key={o.id}>
          {placed === o.id && o.status === "PENDING" && (
            <strong>Order confirmed</strong>
          )}
          <strong style={{ overflowWrap: "anywhere" }}>{o.orderNumber}</strong>
          <p>
            {o.status} · {money(o.totalAmount)} ·{" "}
            {new Date(o.createdAt + "Z").toLocaleDateString("en-IN")}
          </p>
          <button
            disabled={working}
            onClick={() =>
              run(async () => show(await api.get("/orders/" + o.id)))
            }
          >
            View items
          </button>
          <button
            className="trackToggle"
            aria-expanded={tracking === o.id}
            onClick={() => track(tracking === o.id ? null : o.id)}
          >
            {tracking === o.id ? "Hide tracking" : "Track order"}
          </button>
          {tracking === o.id && (
            <Tracking order={o} update={setOrders} refreshInvoice={show} />
          )}
          {detail?.order.id === o.id && <Invoice detail={detail} />}
          {o.status === "PENDING" && (
            <button
              disabled={working}
              onClick={() => {
                if (confirm("Cancel this order and return the items to stock?"))
                  run(async () => {
                    await api.post("/orders/" + o.id + "/cancel");
                    location.replace("/orders");
                  });
              }}
            >
              Cancel order
            </button>
          )}
        </div>
      ))}
    </>
  );
}
export function Account({ i }) {
  const { user } = useBasket();
  return (
    <div className="account">
      {!user ? <Login orders={i === 5} /> : i === 5 ? <History /> : <Profile />}
    </div>
  );
}

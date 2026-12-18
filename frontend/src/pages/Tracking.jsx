import { DeliveryTrack } from "./Delivery";
import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle,
  Package,
  Truck,
  ShoppingBag,
  MapPin,
} from "lucide-react";
import { api } from "../api/client";
import "./tracking.css";

const steps = [
  [
    "Order placed",
    ShoppingBag,
    "The store received your order. Waiting for confirmation.",
  ],
  [
    "Confirmed",
    CheckCircle,
    "The store accepted your order and is preparing your groceries.",
  ],
  ["Packed", Package, "Your groceries are packed and ready for dispatch."],
  ["Shipped", Truck, "Your order is on its way to the delivery address."],
  ["Delivered", MapPin, "Delivery is complete."],
];
const stage = {
  PENDING: 0,
  PAID: 0,
  CONFIRMED: 1,
  PACKED: 2,
  SHIPPED: 3,
  DELIVERED: 4,
};
function date(value) {
  return new Date(value + "Z").toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
export default function Tracking({ order, update, refreshInvoice }) {
  const [details, setDetails] = useState(null);
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true,
      timer;
    async function check() {
      try {
        const data = await api.get("/orders/" + order.id);
        if (!live) return;
        fail("");
        setDetails(data);
        update((list) => list.map((o) => (o.id === order.id ? data.order : o)));
        refreshInvoice((old) => (old?.order.id === order.id ? data : old));
        if (!(stage[data.order.status] < 4)) return;
      } catch (e) {
        if (!live) return;
        fail(e.message);
      }
      timer = setTimeout(check, 5000);
    }
    check();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [order.id, attempt, update, refreshInvoice]);
  const current = stage[order.status];
  return (
    <section className="orderTrack" aria-label="Delivery progress">
      <header>
        <strong aria-live="polite">
          {steps[current]?.[0] ??
            ({ CANCELLED: "Order cancelled", REFUNDED: "Order refunded" }[
              order.status
            ] ||
              order.status)}
        </strong>
        <button onClick={() => retry((n) => n + 1)}>Refresh</button>
      </header>
      {current !== undefined && (
        <>
          <ol>
            {steps.map(([label, Icon], i) => (
              <li
                key={label}
                aria-current={i === current ? "step" : undefined}
                className={i <= current ? "reached" : ""}
              >
                <span>
                  {i < current ? <Check size={17} /> : <Icon size={17} />}
                </span>
                {label}
              </li>
            ))}
          </ol>
          <p>{steps[current][2]}</p>
        </>
      )}
      {order.status === "SHIPPED" && <DeliveryTrack id={order.id} />}
      {order.updatedAt && <small>Order updated {date(order.updatedAt)}</small>}
      {error ? (
        <p role="alert">Showing last known status. {error}</p>
      ) : !details ? (
        <p>Checking order…</p>
      ) : null}
      {details && (
        <footer>
          <b>
            {details.items.reduce((n, line) => n + line.quantity, 0)} items ·{" "}
            {details.receipt.recipient}
          </b>
          <div>{details.receipt.deliveryAddress}</div>
          {current < 4 && <small>Checks for updates every 5 seconds</small>}
        </footer>
      )}
    </section>
  );
}

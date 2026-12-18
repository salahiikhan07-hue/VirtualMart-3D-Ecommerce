import { api } from "../api/client";

export function PartnerList({ load, drivers, busy }) {
  return (
    <section className="adCard">
      <h2>Delivery partners</h2>
      <p>
        Create a dedicated partner login. Share credentials privately.{" "}
        <a href="/delivery" target="_blank" rel="noreferrer">
          Open partner dashboard
        </a>
      </p>
      <form
        className="adFields"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const body = Object.fromEntries(new FormData(form));
          load(async () => {
            await api.post("/admin/drivers", body);
            form.reset();
          });
        }}
      >
        <label>
          Partner name
          <input required name="fullName" maxLength={150} />
        </label>
        <label>
          Partner email
          <input name="email" type="email" autoComplete="off" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
          />
        </label>
        <button className="primary" disabled={busy}>
          Create partner
        </button>
      </form>
      <h2>Active partners</h2>
      {drivers.length ? (
        drivers.map((d) => (
          <p key={d.id}>
            {d.name} · {d.email}
          </p>
        ))
      ) : (
        <p>No partners found.</p>
      )}
    </section>
  );
}
export function Assignment({ order, drivers, load, busy }) {
  if (!drivers.length)
    return <small>Add a partner in Drivers to use delivery codes.</small>;
  return (
    <label>
      Delivery partner
      <select
        aria-label={"Partner for " + order.number}
        value={order.driverId || ""}
        disabled={busy}
        onChange={(e) => {
          const driverId = Number(e.target.value);
          if (
            confirm(
              "Assign this delivery? Previous codes and location will be cleared.",
            )
          )
            load(() =>
              api.put("/admin/orders/" + order.id + "/driver", { driverId }),
            );
        }}
      >
        <option value="" disabled>
          Assign partner
        </option>
        {drivers.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name} · {d.email}
          </option>
        ))}
      </select>
    </label>
  );
}

export function downloadReport(data) {
  const rows = [
    [
      "Order",
      "Order date",
      "Order status",
      "Order total INR",
      "Payment method",
      "Payment status",
      "Paid date",
      "Revenue INR",
      "Units",
    ],
  ];
  const totals = new Map();
  for (const item of data.lines)
    totals.set(item.orderId, (totals.get(item.orderId) || 0) + item.quantity);
  for (const order of data.orders) {
    const ps = data.payments.filter((p) => p.orderId === order.id);
    const paid = ps.filter(
      (p) =>
        p.status === "SUCCESS" &&
        p.method !== "DEMO_ONLINE" &&
        !["CANCELLED", "REFUNDED"].includes(order.status),
    );
    rows.push([
      order.number,
      order.created,
      order.status,
      order.amount.toFixed(2),
      ps.map((p) => p.method).join(" / "),
      ps.map((p) => p.status).join(" / "),
      paid.map((p) => p.paid).join(" / "),
      (
        paid.reduce((sum, p) => sum + Math.round(p.amount * 100), 0) / 100
      ).toFixed(2),
      totals.get(order.id) || 0,
    ]);
  }
  rows.push([
    "Total collected",
    "",
    "",
    "",
    "",
    "",
    "",
    data.revenue.toFixed(2),
    "",
  ]);
  const cell = (v) =>
    '"' +
    String(v)
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const file = new Blob(
    ["\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download =
    "VirtualMart-sales-" + new Date().toISOString().slice(0, 10) + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

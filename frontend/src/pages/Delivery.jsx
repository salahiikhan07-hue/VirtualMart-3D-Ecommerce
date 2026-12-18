import { useEffect, useState, useRef } from "react";
import { Truck, MapPin, Bell } from "lucide-react";
import { api, token } from "../api/client";
import { money } from "../features/basket/cart";
import "./delivery.css";

export function Notices() {
  const [events, set] = useState([]),
    [toast, notify] = useState("");
  const latest = useRef(null);
  useEffect(() => {
    if (!token()) return;
    let live = true,
      timer,
      hide;
    async function check() {
      try {
        if (!document.hidden) {
          const list = await api.get("/notifications");
          if (!live) return;
          set(list);
          const first = list[0];
          if (first && latest.current !== null && first.id > latest.current) {
            notify(
              "Order " +
                first.number.slice(-6) +
                " · " +
                first.kind.toLowerCase(),
            );
            clearTimeout(hide);
            hide = setTimeout(() => notify(""), 7000);
            window.dispatchEvent(new Event("vm-orders"));
          }
          latest.current = first?.id || 0;
        }
      } catch {
        /* The order screen keeps its own retry action. */
      }
      if (live) timer = setTimeout(check, 4000);
    }
    check();
    return () => {
      live = false;
      clearTimeout(timer);
      clearTimeout(hide);
    };
  }, []);
  if (!events.length) return null;
  return (
    <div className="vmNotices">
      {toast && (
        <a role="status" href="/orders">
          {toast}
        </a>
      )}
      <details>
        <summary>
          <Bell size={16} />
          Order updates
        </summary>
        {events.map((e) => (
          <div key={e.id}>
            <b>
              {e.number.slice(-6)} · {e.kind}
            </b>{" "}
            · {new Date(e.created).toLocaleString("en-IN")}
            {e.mailState && (
              <details>
                <summary>
                  Confirmation ·{" "}
                  {
                    {
                      LOCAL: "Local preview",
                      QUEUED: "Queued",
                      SENT: "Sent",
                      FAILED: "Send failed",
                    }[e.mailState]
                  }
                </summary>
                {e.body}
              </details>
            )}
          </div>
        ))}
      </details>
    </div>
  );
}

export function DeliveryTrack({ id }) {
  const [point, set] = useState(null),
    [proof, code] = useState(""),
    [map, open] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true,
      timer;
    async function update() {
      try {
        const data = await api.get("/orders/" + id + "/delivery");
        if (live) {
          set(data);
          fail("");
        }
      } catch (e) {
        if (live) {
          fail(e.message);
          set(null);
        }
      }
      if (live) timer = setTimeout(update, 5000);
    }
    update();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [id]);
  useEffect(() => {
    if (proof) {
      const t = setTimeout(() => code(""), 600000);
      return () => clearTimeout(t);
    }
  }, [proof]);
  if (!point?.partner) return error ? <p>{error}</p> : null;
  const { latitude: y, longitude: x } = point;
  async function generate() {
    try {
      code((await api.post("/orders/" + id + "/code")).code);
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <div className="vmDispatch">
      <h3>
        <Truck size={18} /> {point.partner} · Delivery partner
      </h3>
      {x == null ? (
        <p>Waiting for a current location.</p>
      ) : (
        <>
          <p>
            Last reported {new Date(point.locatedAt).toLocaleTimeString()} · {y}
            , {x}
          </p>
          {map ? (
            <iframe
              title="Delivery location"
              referrerPolicy="no-referrer"
              src={
                "https://www.openstreetmap.org/export/embed.html?bbox=" +
                [x - 0.008, y - 0.006, x + 0.008, y + 0.006].join(",") +
                "&layer=mapnik&marker=" +
                y +
                "," +
                x
              }
            />
          ) : (
            <button onClick={() => open(true)}>
              Show location on OpenStreetMap
            </button>
          )}
          {map && <button onClick={() => open(false)}>Hide map</button>}
        </>
      )}
      <p>Give this code to the partner only when you receive your groceries.</p>
      {proof && <strong className="vmProof">{proof}</strong>}
      <button onClick={generate}>
        {proof ? "Replace code" : "Get delivery code"}
      </button>
      <small>Valid for 10 minutes. A new code replaces the old one.</small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

const driverHeaders = (t) => ({
  anonymous: true,
  headers: { Authorization: "Bearer " + t },
});
function Job({ job, auth, reload }) {
  const [sharing, share] = useState(false),
    [issue, fail] = useState(""),
    [busy, wait] = useState(false),
    [last, stamp] = useState("");
  const route = "/driver/jobs/" + job.id;
  useEffect(() => {
    if (!sharing) return;
    let live = true,
      sending = false;
    function send() {
      if (sending) return;
      sending = true;
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          if (!live) return;
          try {
            await api.put(
              route + "/location",
              { latitude: coords.latitude, longitude: coords.longitude },
              driverHeaders(auth),
            );
            if (live) stamp(new Date().toLocaleTimeString());
            else await api.delete(route + "/location", driverHeaders(auth));
          } catch (e) {
            if (live) {
              fail(e.message);
              share(false);
            }
          } finally {
            sending = false;
          }
        },
        () => {
          if (live) {
            fail("Location unavailable. Check browser permissions.");
            share(false);
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
      );
    }
    send();
    const timer = setInterval(send, 12000);
    return () => {
      live = false;
      clearInterval(timer);
      api.delete(route + "/location", driverHeaders(auth)).catch(() => {});
    };
  }, [sharing, auth, route]);
  async function submit(e) {
    e.preventDefault();
    wait(true);
    fail("");
    try {
      await api.post(
        route + "/complete",
        Object.fromEntries(new FormData(e.currentTarget)),
        driverHeaders(auth),
      );
      reload("Delivery confirmed.");
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <small>{job.number}</small>
      <h2>
        {job.recipient} · {job.status}
      </h2>
      <p>
        <MapPin size={17} /> {job.address}
      </p>
      <a href={"tel:" + job.phone}>{job.phone}</a>
      <p>
        {job.method === "COD"
          ? "Cash due " + money(job.amount)
          : job.method === "DEMO_ONLINE"
            ? "Demo payment · No collection"
            : job.method}
      </p>
      {job.status === "CONFIRMED" ? (<p>Assigned to you. Waiting for the store to pack this order.</p>) : job.status === "PACKED" ? (
        <p>Waiting for dispatch by the store.</p>
      ) : (
        <>
          <button
            onClick={() => {
              fail("");
              share(!sharing);
            }}
            disabled={!navigator.geolocation}
          >
            {sharing ? "Stop sharing" : "Share my location"}
          </button>
          <small>
            {sharing
              ? "Sharing with this customer while this page stays open. " + last
              : "Location sharing is off. GPS needs HTTPS or localhost."}
          </small>
          <form onSubmit={submit}>
            <label>
              Customer delivery code
              <input
                required
                pattern="[0-9]{6}"
                name="code"
                inputMode="numeric"
                maxLength={6}
                autoComplete="off"
              />
            </label>
            <button disabled={busy}>Confirm delivery</button>
          </form>
        </>
      )}
      {issue && <p role="alert">{issue}</p>}
    </article>
  );
}
export default function Delivery() {
  const [auth, set] = useState(() => sessionStorage.getItem("vm-driver")),
    [jobs, list] = useState(null),
    [error, fail] = useState(""),
    [refresh, bump] = useState(0),
    [notice, say] = useState("");
  function signOut() {
    sessionStorage.removeItem("vm-driver");
    set(null);
    list(null);
    say("");
  }
  useEffect(() => {
    if (!auth) return;
    let live = true,
      timer;
    async function load() {
      try {
        const rows = await api.get("/driver/jobs", driverHeaders(auth));
        if (live) {
          list(rows);
          fail("");
        }
      } catch (e) {
        if (live) {
          if ([401, 403].includes(e.status)) signOut();
          fail(e.message);
        }
      }
      if (live) timer = setTimeout(load, 6000);
    }
    load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [auth, refresh]);
  async function login(e) {
    e.preventDefault();
    try {
      const { accessToken } = await api.post(
        "/auth/login",
        Object.fromEntries(new FormData(e.currentTarget)),
        { anonymous: true },
      );
      await api.get("/driver/jobs", driverHeaders(accessToken));
      sessionStorage.setItem("vm-driver", accessToken);
      set(accessToken);
      fail("");
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <main className="vmDispatch partner">
      <a href="/">VirtualMart · Shop</a>
      <h1>Delivery partner</h1>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!auth ? (
        <form onSubmit={login}>
          <label>
            Email
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
          <button>Partner sign in</button>
        </form>
      ) : (
        <>
          <button onClick={() => bump((n) => n + 1)}>Refresh jobs</button>{" "}
          <button onClick={signOut}>Sign out</button>
          {!jobs ? (
            <p>Loading deliveries…</p>
          ) : !jobs.length ? (
            <p>No active deliveries assigned. The store can assign you in Orders after confirming an order. Checking every 6 seconds.</p>
          ) : (
            jobs.map((job) => (
              <Job
                key={job.id}
                auth={auth}
                job={job}
                reload={(message) => {
                  say(message);
                  bump((n) => n + 1);
                }}
              />
            ))
          )}
        </>
      )}
    </main>
  );
}

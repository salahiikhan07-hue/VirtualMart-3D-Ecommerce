import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  guestCart,
  limit,
  summarize,
  updateCart,
} from "./features/basket/cart";
import {
  api,
  catalog,
  decodeCart,
  saveCart,
  token,
  logout,
} from "./api/client";
import "./styles/account.css";
const BasketContext = createContext(null);
export const useBasket = () => useContext(BasketContext);
export function BasketProvider({ children }) {
  const [data, set] = useState(null),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    Promise.all([
      catalog(),
      token() ? api.get("/auth/me") : null,
      token() ? api.get("/cart") : null,
    ])
      .then(([catalogue, user, cart]) => {
        if (!live) return;
        const { items } = catalogue;
        const initial = cart ? decodeCart(cart, items) : guestCart.load(items);
        set({ ...catalogue, user, cart, initial });
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, []);
  if (!data)
    return (
      <div role={error ? "alert" : "status"} className="account panel">
        <h2>VirtualMart</h2>
        <p>{error || "Loading the store…"}</p>
        {error && (
          <>
            <button className="btn" onClick={() => location.reload()}>
              Retry
            </button>
            {token() && <button onClick={() => logout()}>Sign out</button>}
          </>
        )}
      </div>
    );
  return <Session {...data}>{children}</Session>;
}
function Session({ children, user, items, departments, cart, initial }) {
  const [basket, set] = useState(initial),
    [saved, setSaved] = useState(true);
  const [held, hold] = useState(
    () => sessionStorage.getItem("vm-held") === "yes",
  );
  const [syncError, fail] = useState(""),
    [pending, busy] = useState(false);
  const [server, setServer] = useState(cart);
  const latest = useRef(initial),
    running = useRef(false),
    remote = useRef(cart);
  const summary = useMemo(() => summarize(basket, items), [basket, items]);
  useEffect(() => {
    if (summary.count) hold(true);
    if (held) sessionStorage.setItem("vm-held", "yes");
  }, [summary.count, held]);
  // Coalesce rapid edits while preserving server version order.
  async function flush() {
    if (running.current) return;
    running.current = true;
    busy(true);
    try {
      let snapshot;
      do {
        snapshot = latest.current;
        remote.current = await saveCart(remote.current, items, snapshot);
        setServer(remote.current);
      } while (snapshot !== latest.current);
    } catch (e) {
      const previous = decodeCart(remote.current, items);
      latest.current = previous;
      set(previous);
      fail(e.message + " Reload to reconcile your basket with the server.");
    } finally {
      running.current = false;
      busy(false);
    }
  }
  function change(id, n) {
    if (syncError) return false;
    const next = updateCart(latest.current, items, id, n);
    if (next === latest.current) return false;
    latest.current = next;
    set(next);
    if (user) flush();
    else
      try {
        guestCart.save(next, items);
        setSaved(true);
      } catch {
        setSaved(false);
      }
    return true;
  }
  useEffect(() => {
    if (!pending) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);
  return (
    <BasketContext.Provider
      value={{
        user,
        items,
        departments,
        basket,
        change,
        ...summary,
        available: (i) => Math.max(0, limit(i, items) - (basket[i] || 0)),
        held: held || summary.count > 0,
        collect: () => hold(true),
        saved,
        server,
        pending: pending || !!syncError,
      }}
    >
      {syncError && (
        <div className="apiWarning" role="alert">
          {syncError}
          <button onClick={() => location.reload()}>Reload</button>
        </div>
      )}
      {pending && (
        <small className="apiWarning" role="status">
          Saving basket…
        </small>
      )}
      {children}
    </BasketContext.Provider>
  );
}

import { Doors, Shoppers } from "./StoreLife";
import Scanner from "./Scanner";
import { layout } from "../api/client";
import { Focus, Flight, ProductDialog, chime } from "./Pickup";
import { useBasket } from "../BasketContext";
import CarriedBasket from "./CarriedBasket";
import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { Link } from "react-router-dom";
import { Color, Matrix4, Raycaster, Vector2 } from "three";
import { useNavigate } from "react-router-dom";
import { X, ShoppingBasket, BookOpen, MousePointer2 } from "lucide-react";
import Market, { plan, clear, nearby, configureLayout } from "./Market";
import "./store.css";

// Allow free camera look even when the trolley meets a shelf.
function fits(x, z, yaw) {
  const sx = Math.sin(yaw),
    sz = Math.cos(yaw);
  return [0.46, 0.85, 1.27].every((d) => clear(x - sx * d, z - sz * d));
}
function steerCart(p) {
  if (fits(p.x, p.z, p.yaw)) return p.yaw;
  if (p.cartYaw != null && fits(p.x, p.z, p.cartYaw)) return p.cartYaw;
  for (let i = 1; i <= 12; i++)
    for (const sign of [-1, 1]) {
      const angle = p.yaw + (i * sign * Math.PI) / 12;
      if (fits(p.x, p.z, angle)) return angle;
    }
  return null;
}

export function advance(p, side, forward, speed, dt) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  const distance =
    (Math.min(dt, 0.075) * speed) / Math.max(1, Math.hypot(side, forward));
  const steps = Math.max(1, Math.ceil(distance / 0.035));
  const dx = ((side * c - forward * s) * distance) / steps,
    dz = (-(forward * c + side * s) * distance) / steps;
  for (let i = 0; i < steps; i++) {
    if (
      clear(p.x + dx, p.z) &&
      (p.cartYaw == null || fits(p.x + dx, p.z, p.cartYaw))
    )
      p.x += dx;
    if (
      clear(p.x, p.z + dz) &&
      (p.cartYaw == null || fits(p.x, p.z + dz, p.cartYaw))
    )
      p.z += dz;
  }
}
// A single instanced mesh keeps the optional follow view inexpensive.
function Customer({ avatar, trolley }) {
  const parts = [
    [0, 1.51, 0, 0.31, 0.34, 0.31, "#be845c"],
    [0, 1.67, 0.03, 0.34, 0.15, 0.34, "#43291d"],
    [0, 1.52, 0.14, 0.34, 0.24, 0.09, "#43291d"],
    [0, 1.07, 0, 0.46, 0.6, 0.3, "#087354"],
  ];
  for (const s of [-1, 1])
    parts.push(
      [s * 0.28, 1.1, 0, 0.1, 0.37, 0.25, "#075940"],
      trolley
        ? [s * 0.27, 1.04, -0.27, 0.115, 0.12, 0.48, "#be845c"]
        : [s * 0.28, 0.8, 0, 0.1, 0.24, 0.18, "#be845c"],
      [s * 0.12, 0.45, 0, 0.2, 0.72, 0.23, "#253349"],
      [s * 0.12, 0.08, -0.04, 0.21, 0.16, 0.32, "#eeeeea"],
    );
  return (
    <instancedMesh
      ref={(mesh) => {
        avatar.current = mesh;
        if (!mesh) return;
        parts.forEach(([x, y, z, w, h, d, c], i) => {
          mesh.setMatrixAt(
            i,
            new Matrix4().makeScale(w, h, d).setPosition(x, y, z),
          );
          mesh.setColorAt(i, new Color(c));
        });
      }}
      args={[null, null, parts.length]}
      raycast={() => null}
    >
      <boxGeometry />
      <meshLambertMaterial />
    </instancedMesh>
  );
}
function Walk({ trolley, input, marker, update, actions, setLocked, third }) {
  const avatar = useRef();
  useEffect(() => {
    input.current.redraw?.();
  }, [third, input]);
  const { gl, get, invalidate } = useThree();
  const pos = useRef({ x: 0, z: 10, yaw: 0, pitch: -0.08 });
  useEffect(() => {
    const el = gl.domElement,
      p = pos.current,
      control = input.current;
    const ray = new Raycaster(),
      point = new Vector2();
    const locked = () => document.pointerLockElement === el;
    let drag = null;
    function pick(e) {
      const { camera, scene } = get();
      camera.updateMatrixWorld();
      const rect = el.getBoundingClientRect();
      if (e && !locked())
        point.set(
          (2 * (e.clientX - rect.left)) / rect.width - 1,
          1 - (2 * (e.clientY - rect.top)) / rect.height,
        );
      else point.set(0, 0);
      ray.setFromCamera(point, camera);
      const hit = ray.intersectObjects(scene.children, true)[0];
      if (hit?.object.userData.carried) return "basket";
      return (
        hit?.object.userData.products?.[hit.instanceId ?? hit.faceIndex] ?? null
      );
    }
    let timer,
      last = 0;
    control.aim = () => {
      if (actions.current.busy || actions.current.receipt.current?.open) return;
      clearTimeout(timer);
      const scan = () => {
        if (actions.current.busy || actions.current.receipt.current?.open)
          return;
        last = performance.now();
        const hit = pick(control.cursor);
        actions.current.focus(hit?.center && !hit.hidden ? hit : null);
      };
      const delay = 95 - (performance.now() - last);
      if (delay <= 0) scan();
      else timer = setTimeout(scan, delay);
    };
    function interact(e) {
      const a = actions.current;
      if (a.busy) return;
      const hit = pick(e || control.cursor);
      const spot = nearby(p.x, p.z, p.yaw);
      if (hit === "basket") return a.inspect();
      if (
        hit === "collect" ||
        (!e && !control.cursor && spot?.[5] === 8 && !a.held)
      )
        return a.collect();
      if (spot?.[5] === 9) return a.use(spot);
      if (hit?.center && !hit.hidden) return a.open(hit);
      if (!e || spot?.[5] >= 8) a.use(spot);
    }
    control.interact = interact;
    control.redraw = invalidate;
    function look(dx, dy, sensitivity) {
      control.cursor = null;
      p.yaw -= dx * sensitivity;
      p.pitch = Math.max(-1.32, Math.min(1.12, p.pitch - dy * sensitivity));
      invalidate();
      control.aim();
    }
    function down(e) {
      if (e.button !== 0 || drag) return;
      if (locked()) {
        interact();
        return;
      }
      el.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    }
    function move(e) {
      if (!drag && !locked() && e.pointerType === "mouse") {
        control.cursor = { clientX: e.clientX, clientY: e.clientY };
        control.aim();
        return;
      }
      if (!drag || drag.id !== e.pointerId || locked()) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: true };
      look(dx, dy, 0.005);
    }
    function up(e) {
      if (drag?.id !== e.pointerId) return;
      if (!drag.moved && e.type === "pointerup") interact(e);
      drag = null;
    }
    function mouse(e) {
      if (locked()) look(e.movementX, e.movementY, 0.0025);
    }
    function key(e) {
      if (actions.current.busy || actions.current.receipt.current?.open) return;
      if (
        e.type === "keydown" &&
        e.target instanceof HTMLSelectElement &&
        !locked()
      )
        return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === "Escape" && locked()) {
        document.exitPointerLock();
        return;
      }
      if (e.code === "KeyB" && e.type === "keydown" && !e.repeat)
        actions.current.inspect();
      if (e.code === "KeyC" && e.type === "keydown" && !e.repeat)
        actions.current.toggle((v) => !v);
      if (e.code === "KeyE" && e.type === "keydown" && !e.repeat) interact();
      if (e.code.startsWith("Arrow")) e.preventDefault();
      control.keys[e.code] = e.type === "keydown";
      invalidate();
    }
    function reset() {
      control.keys = {};
      control.x = control.y = 0;
      drag = null;
    }
    function lockChange() {
      drag = null;
      control.cursor = null;
      control.aim();
      setLocked(locked());
    }
    function failed() {
      actions.current.message("Mouse look unavailable. Drag to look around.");
    }
    const events = [
      [el, "pointerdown", down],
      [el, "pointermove", move],
      [el, "pointerup", up],
      [
        el,
        "pointerleave",
        () => {
          control.cursor = null;
          control.aim();
        },
      ],
      [el, "lostpointercapture", up],
      [document, "mousemove", mouse],
      [document, "pointerlockchange", lockChange],
      [document, "pointerlockerror", failed],
      [window, "keydown", key],
      [window, "keyup", key],
      [window, "blur", reset],
    ];
    events.forEach(([t, n, f]) => t.addEventListener(n, f));
    invalidate();
    return () => {
      clearTimeout(timer);
      events.forEach(([t, n, f]) => t.removeEventListener(n, f));
      if (locked()) document.exitPointerLock();
    };
  }, [gl, get, invalidate, input, actions, setLocked]);
  useFrame(({ camera }, dt) => {
    const p = pos.current,
      { keys: k, x, y } = input.current;
    const forward =
      Number(!!(k.KeyW || k.ArrowUp)) - Number(!!(k.KeyS || k.ArrowDown)) - y;
    const side =
      Number(!!(k.KeyD || k.ArrowRight)) -
      Number(!!(k.KeyA || k.ArrowLeft)) +
      x;
    const turn = Number(!!k.KeyQ) - Number(!!k.KeyR);
    p.yaw += turn * Math.min(dt, 0.075) * 1.8;
    const ox = p.x,
      oz = p.z;
    p.cartYaw = actions.current.trolley ? steerCart(p) : null;
    advance(p, side, forward, k.ShiftLeft || k.ShiftRight ? 6 : 3.5, dt);
    let back = 0;
    if (third && avatar.current) {
      const sx = Math.sin(p.yaw),
        sz = Math.cos(p.yaw);
      while (
        back < 2.1 &&
        clear(p.x + sx * (back + 0.1), p.z + sz * (back + 0.1))
      )
        back += 0.1;
      if (back < 0.65) back = 0;
      avatar.current.visible = back > 0;
      avatar.current.position.set(p.x, 0, p.z);
      avatar.current.rotation.y = p.cartYaw ?? p.yaw;
    }
    Object.assign(input.current, {
      distance: Math.hypot(p.x - ox, p.z - oz),
      player: p,
      back,
    });
    const shoulder = trolley && back ? Math.min(1.1, back * 0.53) : 0;
    const cx = p.x + back * Math.sin(p.yaw),
      cz = p.z + back * Math.cos(p.yaw);
    const offset = clear(
      cx + shoulder * Math.cos(p.yaw),
      cz - shoulder * Math.sin(p.yaw),
    )
      ? shoulder
      : 0;
    camera.position.set(
      cx + offset * Math.cos(p.yaw),
      1.64 + back * 0.33,
      cz - offset * Math.sin(p.yaw),
    );
    camera.rotation.set(
      p.pitch - (trolley && back ? 0.27 : 0),
      p.yaw + Math.atan2(offset, back + 1.3),
      0,
      "YXZ",
    );
    marker.current?.setAttribute(
      "transform",
      "translate(" +
        p.x +
        " " +
        p.z +
        ") rotate(" +
        (-p.yaw * 180) / Math.PI +
        ")",
    );
    update(nearby(p.x, p.z, p.yaw));
    if (turn || forward || side) {
      input.current.cursor = null;
      input.current.aim?.();
      invalidate();
    }
  });
  return third ? <Customer avatar={avatar} trolley={trolley} /> : null;
}
function Joystick({ input }) {
  function steer(e) {
    const el = e.currentTarget;
    if (e.type === "pointerdown") el.setPointerCapture(e.pointerId);
    if (!el.hasPointerCapture(e.pointerId)) return;
    const r = el.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    const size = Math.max(34, Math.hypot(dx, dy));
    input.current.x = dx / size;
    input.current.y = dy / size;
    el.firstChild.style.transform =
      "translate(" + (34 * dx) / size + "px," + (34 * dy) / size + "px)";
    input.current.redraw?.();
  }
  return (
    <div
      className="vmStick"
      aria-label="Movement joystick"
      role="group"
      onPointerDown={steer}
      onPointerMove={steer}
      onLostPointerCapture={(e) => {
        input.current.x = input.current.y = 0;
        e.currentTarget.firstChild.style.transform = "none";
      }}
    >
      <i />
    </div>
  );
}
function MapView({ marker }) {
  return (
    <svg className="vmMap" viewBox="-15 -13 30 26" aria-label="Store map">
      <rect
        x="-14"
        y="-12"
        width="28"
        height="24"
        fill="#f8f6ec"
        stroke="#528874"
        strokeWidth=".2"
      />
      {plan.map(([x, z, w, d, name, id]) => (
        <g key={name + x + z}>
          <rect
            x={x - w / 2}
            y={z - d / 2}
            width={w}
            height={Math.max(0.3, d)}
            fill={id >= 8 ? "#d99842" : "#75a996"}
            rx=".2"
          />
          <text
            x={x}
            y={z + 0.25}
            transform={
              d > w && id < 8 ? "rotate(-90 " + x + " " + z + ")" : undefined
            }
            fontSize=".68"
            fontWeight="bold"
            textAnchor="middle"
            fill="#102c21"
          >
            {id === 9
              ? name.slice(-2)
              : ({
                  "Pantry staples": "Pantry",
                  "Spice bazaar": "Spices",
                  "Sweet treats": "Sweets",
                  Breakfast: "AM",
                  Clothing: "Clothes",
                  Footwear: "Shoes",
                  Bakery: "Bakery",
                  "Frozen foods": "Frozen",
                  F1: "F1",
                  F2: "F2",
                  F3: "F3",
                  F4: "F4",
                }[name] ??
                [
                  "Fruit",
                  "Veg",
                  "Food",
                  "Milk",
                  "Drinks",
                  "Snacks",
                  "Care",
                  "Home",
                  "B",
                  "$",
                  "IN",
                  "OUT",
                ][id])}
          </text>
        </g>
      ))}
      <path
        ref={marker}
        d="M0 -1.35 L.95 .95 L0 .55 L-.95 .95Z"
        fill="#00503c"
        stroke="white"
        strokeWidth=".22"
      />
    </svg>
  );
}
function ShelfPicker({ slots, items, add, locked }) {
  const { available } = useBasket();
  const [selected, select] = useState(slots[0].index);
  return (
    <div className="vmPicker">
      <select
        aria-label="Choose a product"
        value={selected}
        onChange={(e) => {
          select(Number(e.target.value));
          e.target.blur();
        }}
      >
        {[...new Set(slots.map((p) => p.index))].map((i) => (
          <option key={i} value={i}>
            {items[i][1]} · {items[i][2]} · ₹{items[i][3]}
          </option>
        ))}
      </select>
      <button onClick={() => add(selected)}>
        Inspect · {available(selected)} left
      </button>
      {locked && <small>Press Esc to use these buttons</small>}
    </div>
  );
}
export default function StorePage() {
  const { items } = useBasket();
  const [ready, setReady] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    layout()
      .then((data) => {
        if (!live) return;
        configureLayout(data, items);
        setReady(true);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [items]);
  if (error)
    return (
      <div className="account panel" role="alert">
        {error}
        <button onClick={() => location.reload()}>Retry</button>
        <Link to="/products">Shop in 2D</Link>
      </div>
    );
  return ready ? (
    <Experience />
  ) : (
    <div className="vmLoading">Loading aisles…</div>
  );
}
function Experience() {
  const {
    basket,
    change,
    items,
    count,
    total,
    delivery,
    payable,
    held,
    collect,
    available,
  } = useBasket();
  const input = useRef({ keys: {}, x: 0, y: 0 }),
    marker = useRef(),
    canvas = useRef(),
    actions = useRef(),
    timer = useRef();
  const navigate = useNavigate();
  const receipt = useRef(null);
  const [scan, setScan] = useState(null);
  const [trolley, setTrolley] = useState(false);
  const [shut, setShut] = useState(null);

  const [third, toggle] = useState(false);
  const [ready, setReady] = useState(false),
    [spot, setSpot] = useState(null),
    [locked, setLocked] = useState(false),
    [notice, setNotice] = useState("");
  const fridge = spot?.[6]?.cooler ? spot[4] : null;
  const id = spot?.[5];
  useEffect(() => () => clearTimeout(timer.current), []);
  function message(text) {
    clearTimeout(timer.current);
    setNotice(text);
    timer.current = setTimeout(() => setNotice(""), 1900);
  }
  const [target, focus] = useState(null),
    [detail, show] = useState(null),
    [flight, fly] = useState(null);
  function open(unit) {
    if (!unit || detail || flight) return;
    setShut(null);
    if (document.pointerLockElement) document.exitPointerLock();
    input.current.keys = {};
    input.current.x = input.current.y = 0;
    focus(null);
    show(unit);
  }
  function add(i) {
    const { player, units } = input.current;
    const candidates = units.filter((u) => u.id === i && !u.hidden);
    const rank = (u) =>
      Math.hypot(
        u.center.x - player.x,
        u.center.z - player.z,
        u.center.y - 1.55,
      );
    open(candidates.sort((a, b) => rank(a) - rank(b))[0]);
  }
  function confirm(qty, muted) {
    const i = detail.id;
    if (!Number.isInteger(qty) || qty < 1 || qty > available(i)) return;
    input.current.picked = detail;
    if (!change(i, qty)) {
      show(null);
      message("Basket not saved. Reload to refresh.");
      return;
    }
    show(null);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      fly({ unit: detail, item: items[i] });
    message("Added " + items[i][1] + " × " + qty);
    if (!muted) chime();
  }
  function useSpot(target) {
    const i = target?.[5];
    if (i === 8) {
      collect();
      message("Ready to shop");
    } else if (i === 9) startScan(target);
    else if (i >= 10) navigate("/");
    else if (target?.[6]?.slots.length) add(target[6].slots[0].index);
    else message("Move closer to a shelf or counter");
  }
  function startScan(counter) {
    if (!count) return inspect();
    receipt.current.close();
    if (document.pointerLockElement) document.exitPointerLock();
    input.current.keys = {};
    input.current.x = input.current.y = 0;
    const lines = items.flatMap((item, i) =>
      basket[i] > 0
        ? [
            {
              item,
              quantity: basket[i],
              unit: input.current.units.find((u) => u.id === i) || {
                id: i,
                color: "#e89734",
              },
            },
          ]
        : [],
    );
    setScan({ counter: counter[4], lines, total });
  }
  function inspect() {
    if (document.pointerLockElement) document.exitPointerLock();
    input.current.keys = {};
    input.current.x = input.current.y = 0;
    receipt.current.showModal();
  }
  actions.current = {
    focus,
    open,
    held,
    trolley,
    busy: !!(detail || flight || scan),
    inspect,
    collect: () => {
      collect();
      message("Ready to shop");
    },
    receipt,
    toggle,
    add,
    use: useSpot,
    message,
  };
  async function lock() {
    try {
      await canvas.current.requestPointerLock();
    } catch {
      message("Drag to look around instead");
    }
  }
  const prompt =
    id === 8
      ? held || count
        ? "Basket collected ✓"
        : "Collect basket"
      : id === 9
        ? "Review basket at checkout"
        : id >= 10
          ? "Leave supermarket"
          : "Interact";
  return (
    <main className="vm">
      <Canvas
        frameloop="demand"
        dpr={[1, 1.35]}
        gl={{ antialias: true }}
        onCreated={(s) => {
          canvas.current = s.gl.domElement;
          requestAnimationFrame(() =>
            requestAnimationFrame(() => setReady(true)),
          );
        }}
      >
        <PerspectiveCamera
          makeDefault
          position={[0, 1.64, 10]}
          fov={70}
          near={0.04}
          far={55}
        />
        <Market input={input} basket={basket} items={items} />
        <Walk
          trolley={trolley}
          input={input}
          marker={marker}
          update={(next) => {
            if (next !== spot) {
              setSpot(next);
              setShut(null);
            }
          }}
          actions={actions}
          setLocked={setLocked}
          third={third}
        />
        <Doors open={shut === fridge ? null : fridge} input={input} />
        <Shoppers input={input} />
        {held && (
          <CarriedBasket
            trolley={trolley}
            input={input}
            basket={basket}
            items={items}
          />
        )}
        {target && <Focus unit={target} />}
        {flight && (
          <Flight flight={flight} input={input} finish={() => fly(null)} />
        )}
      </Canvas>
      {scan && (
        <Scanner
          {...scan}
          cancel={() => setScan(null)}
          finish={() => navigate("/checkout")}
        />
      )}
      {detail && (
        <ProductDialog
          unit={detail}
          close={() => show(null)}
          confirm={confirm}
        />
      )}
      {target && !target.hidden && (
        <div className="vmTarget">
          <strong>
            {items[target.id][1]} · ₹{items[target.id][3]}
          </strong>
          <small>
            {available(target.id)} in stock · Click or press E to inspect
          </small>
        </div>
      )}
      <div className="vmTop">
        <Link to="/">
          <X size={18} /> Exit store
        </Link>
        <Link to="/products">
          <BookOpen size={18} /> Shop in 2D
        </Link>
        <button className="vmLock" onClick={lock} disabled={locked}>
          <MousePointer2 size={16} />
          {locked ? "Esc to release" : "Mouse look"}
        </button>
        <button
          className="vmView"
          aria-pressed={third}
          onClick={() => toggle((v) => !v)}
        >
          {third ? "First person" : "Third person"}
        </button>
        <button
          className="vmBasket"
          onClick={inspect}
          aria-label={"Inspect basket, " + count + " items, ₹" + total}
        >
          <ShoppingBasket size={19} />
          <span>My Basket</span> {count} · ₹{total}
        </button>
      </div>
      <dialog
        ref={receipt}
        className="vmReceipt"
        aria-labelledby="receiptTitle"
      >
        <small>{id === 9 ? spot[4] : "My Basket"}</small>
        <h2 id="receiptTitle">Review your basket</h2>
        {!count && <p>Your basket is empty. Pick up items before checkout.</p>}
        {items.map(
          ([, name, unit, price], i) =>
            basket[i] > 0 && (
              <div key={i}>
                <section>
                  <strong>{name}</strong>
                  <br />
                  <small>
                    {unit} · {basket[i]} × ₹{price}
                  </small>
                </section>
                <strong>₹{price * basket[i]}</strong>
                <fieldset className="basketEdit" aria-label={name}>
                  <button
                    aria-label={"Decrease " + name}
                    onClick={() => change(i, -1)}
                  >
                    −
                  </button>
                  <output>{basket[i]}</output>
                  <button
                    disabled={!available(i)}
                    aria-label={"Increase " + name}
                    onClick={() => change(i, 1)}
                  >
                    +
                  </button>
                  <button
                    aria-label={"Remove " + name}
                    onClick={() => change(i, -basket[i])}
                  >
                    Remove
                  </button>
                </fieldset>
              </div>
            ),
        )}
        <div>
          <strong>Subtotal ₹{total}</strong>
        </div>
        {count > 0 && id === 9 && (
          <>
            <div>
              Delivery <strong>{delivery ? "₹" + delivery : "Free"}</strong>
            </div>
            <div>
              Total <strong>₹{payable}</strong>
            </div>
            <button onClick={() => startScan(spot)}>Proceed to Checkout</button>
          </>
        )}
        <button onClick={() => receipt.current.close()}>
          Continue shopping
        </button>
        {count > 0 && <Link to="/basket">Open basket page</Link>}
      </dialog>
      <div className="vmEquipment">
        <button
          aria-pressed={trolley}
          onClick={() => {
            if (!trolley) {
              if (
                !input.current.player ||
                steerCart(input.current.player) == null
              )
                return message("Move into the aisle to take a trolley");
              collect();
            }
            setTrolley(!trolley);
            message(
              trolley ? "Carrying basket" : "Push with movement controls",
            );
          }}
        >
          {trolley ? "Use basket" : "Use trolley"}
        </button>
        {fridge && (
          <button
            aria-expanded={shut !== fridge}
            onClick={() => setShut(shut === fridge ? null : fridge)}
          >
            {shut === fridge ? "Open" : "Close"} fridge {fridge}
          </button>
        )}
      </div>
      <MapView marker={marker} />
      <div aria-hidden className="vmAim">
        +
      </div>
      <div className="vmNotice" role="status">
        {notice}
      </div>
      <div className="vmPrompt">
        {spot?.[6]?.slots.length ? (
          <ShelfPicker
            key={spot[6].id}
            slots={spot[6].slots}
            items={items}
            basket={basket}
            add={add}
            locked={locked}
          />
        ) : (
          spot &&
          id >= 8 && <button onClick={() => useSpot(spot)}>{prompt}</button>
        )}
        <span>
          {locked
            ? "Aim and click · E to interact · Esc to release"
            : "WASD / arrows · Shift to run · E to interact · B for basket"}
        </span>
      </div>
      <Joystick input={input} />
      <button className="vmUse" onClick={() => input.current.interact?.()}>
        Interact
      </button>
      {!ready && <div className="vmLoading">Opening VirtualMart…</div>}
    </main>
  );
}

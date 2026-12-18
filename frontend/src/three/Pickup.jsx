import { productModel } from "./productModel";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Edges } from "@react-three/drei";
import { Vector3 } from "three";
import { useBasket } from "../BasketContext";
import "./pickup.css";

export function Pack({ item, detail = false, carried = false }) {
  const model = useMemo(() => productModel(item, detail), [item, detail]);
  useEffect(
    () => () => {
      model.material.map.dispose();
      model.material.dispose();
      model.geometry.dispose();
    },
    [model],
  );
  return (
    <mesh
      userData={{ carried }}
      geometry={model.geometry}
      material={model.material}
      scale={detail && model.fresh ? 1.45 : 1}
      dispose={null}
    />
  );
}
const ignore = () => null;
export function Focus({ unit }) {
  if (!unit || unit.hidden) return null;
  return (
    <mesh position={unit.center} raycast={ignore}>
      <boxGeometry args={[unit.w + 0.016, unit.h + 0.018, 0.25]} />
      <meshBasicMaterial
        transparent
        opacity={0.22}
        color="#ffe699"
        depthWrite={false}
      />
      <Edges color="#fff29c" raycast={ignore} />
    </mesh>
  );
}
export function Flight({ flight, input, finish }) {
  const group = useRef(),
    start = useRef(null),
    end = useMemo(() => new Vector3(), []);
  useFrame(({ camera, invalidate }) => {
    const g = group.current;
    if (!g) return;
    const now = performance.now();
    start.current ??= now;
    const t = Math.min(1, (now - start.current) / 650);
    const eased = t * t * (3 - 2 * t);
    if (input.current.carry) input.current.carry.getWorldPosition(end);
    else
      end
        .set(0.08, -0.08, -0.205)
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
    g.position.lerpVectors(flight.unit.center, end, eased);
    g.position.y += Math.sin(t * Math.PI) * 0.26;
    g.scale.setScalar(1 - 0.93 * eased);
    g.quaternion.copy(camera.quaternion);
    g.rotateY(t * Math.PI * 2);
    if (t < 1) invalidate();
    else finish();
  });
  return (
    <group ref={group} position={flight.unit.center}>
      <Pack unit={flight.unit} item={flight.item} />
    </group>
  );
}
export function ProductDialog({ unit, close, confirm }) {
  const { items, available } = useBasket();
  const { id } = unit,
    item = items[id],
    [category, name, weight, price] = item;
  const max = available(id),
    [qty, setQty] = useState(max ? 1 : 0);
  const [muted, mute] = useState(
    () => localStorage.getItem("vm-muted") !== "no",
  );
  const dialog = useRef(),
    orbit = useRef();
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const valid = Number.isInteger(qty) && qty >= 1 && qty <= max;
  return (
    <dialog
      className="vmDetail"
      ref={dialog}
      aria-labelledby="packTitle"
      onCancel={close}
    >
      <div className="packTop">
        <strong>{category}</strong>
        <button onClick={close}>Close ×</button>
      </div>
      <div
        className="packPreview"
        role="img"
        aria-label={"Rotatable 3D image of " + name}
      >
        <Canvas
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ position: [0.26, 0.16, 0.75], fov: 34, near: 0.01 }}
        >
          <ambientLight intensity={1.6} />
          <directionalLight position={[2, 4, 3]} intensity={2.1} />
          <directionalLight position={[-2, 2, -3]} intensity={2.2} />
          <Pack detail item={item} />
          <OrbitControls
            ref={orbit}
            enableZoom={false}
            enablePan={false}
            enableDamping={false}
          />
        </Canvas>
      </div>
      <div className="packTurn">
        <button
          aria-label="Rotate left"
          onClick={() =>
            orbit.current?.setAzimuthalAngle(
              orbit.current.getAzimuthalAngle() + 0.52,
            )
          }
        >
          ↶
        </button>
        Drag to rotate
        <button
          aria-label="Rotate right"
          onClick={() =>
            orbit.current?.setAzimuthalAngle(
              orbit.current.getAzimuthalAngle() + -0.52,
            )
          }
        >
          ↷
        </button>
      </div>
      <h2 id="packTitle">{name}</h2>
      <strong>
        {weight} · ₹{price} each · {max} in stock
      </strong>
      <p>{item.product.description}</p>
      <div className="packQty">
        <button disabled={qty <= 1} onClick={() => setQty(qty - 1)}>
          −
        </button>
        <input
          aria-label="Quantity"
          type="number"
          min="1"
          step="1"
          max={max}
          disabled={!max}
          value={qty}
          onChange={(e) =>
            setQty(e.target.value === "" ? "" : Number(e.target.value))
          }
        />
        <button disabled={qty >= max} onClick={() => setQty(Number(qty) + 1)}>
          +
        </button>
        <button
          aria-pressed={!muted}
          onClick={() => {
            localStorage.setItem("vm-muted", muted ? "no" : "yes");
            mute(!muted);
          }}
        >
          Sound {muted ? "off" : "on"}
        </button>
      </div>
      {!valid && (
        <p role="alert">
          {max
            ? "Choose 1 to " + max + " units."
            : "Out of stock. Return an item from your basket to restock."}
        </p>
      )}
      <button
        className="packAdd"
        disabled={!valid}
        onClick={() => confirm(qty, muted)}
      >
        Add to Basket{valid ? " · ₹" + price * qty : ""}
      </button>
    </dialog>
  );
}
export function chime() {
  if (!window.AudioContext) return;
  const ctx = new AudioContext(),
    tone = ctx.createOscillator(),
    gain = ctx.createGain(),
    now = ctx.currentTime;
  tone.frequency.setValueAtTime(540, now);
  tone.frequency.exponentialRampToValueAtTime(830, now + 0.12);
  gain.gain.setValueAtTime(0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
  tone.connect(gain).connect(ctx.destination);
  tone.onended = () => ctx.close();
  tone.start();
  tone.stop(now + 0.25);
}

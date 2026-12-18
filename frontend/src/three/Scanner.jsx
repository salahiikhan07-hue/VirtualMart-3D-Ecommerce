import { useRef, useEffect, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Pack } from "./Pickup";

function Block({ at, size, color }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}
function Belt({ line, duration, next }) {
  const parcel = useRef(),
    beam = useRef(),
    elapsed = useRef(0);
  useFrame((_, delta) => {
    if (elapsed.current >= duration) return;
    elapsed.current += Math.min(delta, 0.1);
    const t = Math.min(1, elapsed.current / duration);
    const x = 1.38 * Math.max(0, (t - 0.22) / 0.78) - 0.69;
    const height = ["Fruits", "Vegetables"].includes(line.item[0])
      ? 0.11
      : ["Dairy", "Beverages", "Household Essentials"].includes(line.item[0])
        ? 0.14
        : 0.16;
    parcel.current.position.set(
      x,
      height + 0.42 * Math.pow(Math.max(0, 1 - t / 0.22), 2),
      0,
    );
    parcel.current.rotation.z = 0.24 * Math.max(0, 1 - t / 0.22);
    beam.current.visible = Math.abs(x) < 0.14;
    if (t === 1) next();
  });
  return (
    <>
      <ambientLight intensity={1.65} />
      <directionalLight position={[2, 4, 3]} intensity={2.3} />
      <Block at={[0, -0.14, 0]} size={[2.1, 0.22, 0.83]} color="#00674e" />
      <Block at={[0, -0.02, 0]} size={[2, 0.04, 0.65]} color="#263534" />
      {[-1, 1].map((i) => (
        <Block
          key={i}
          at={[0, 0, 0.36 * i]}
          size={[2.1, 0.06, 0.07]}
          color="#c8d6cf"
        />
      ))}
      <Block at={[0, 0, 0]} size={[0.37, 0.008, 0.55]} color="#77b7af" />
      <Block at={[0, 0.25, -0.29]} size={[0.15, 0.5, 0.07]} color="#123b33" />
      <Block at={[0, 0.52, 0]} size={[0.15, 0.055, 0.65]} color="#00674e" />
      <group ref={parcel}>
        <Pack {...line} />
      </group>
      <mesh ref={beam} position={[0, 0.25, 0]} rotation-y={1.57}>
        <planeGeometry args={[0.56, 0.49]} />
        <meshBasicMaterial
          color="#ff3028"
          transparent
          opacity={0.66}
          side={2}
        />
      </mesh>
    </>
  );
}
export default function Scanner({ counter, lines, total, cancel, finish }) {
  const modal = useRef();
  const [index, set] = useState(0);
  useEffect(() => {
    const node = modal.current;
    node.showModal();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = setTimeout(finish, 300);
      return () => clearTimeout(id);
    }
    return () => node.close();
  }, []);
  const line = lines[index];
  return (
    <dialog
      ref={modal}
      className="vmReceipt"
      onCancel={cancel}
      aria-label="Checkout scanner"
    >
      <small>
        {counter} · Scanning {index + 1} of {lines.length}
      </small>
      <h2>
        {line.item[1]} × {line.quantity}
      </h2>
      <section
        style={{
          height: "min(30vh,220px)",
          background: "#e4f1ea",
          borderRadius: 18,
          overflow: "hidden",
        }}
      >
        <Canvas
          dpr={1}
          camera={{ position: [0.36, 0.88, 1.83], fov: 34 }}
          onCreated={({ camera }) => camera.lookAt(0, 0.2, 0)}
        >
          <Belt
            key={index}
            line={line}
            duration={Math.max(0.48, 2.7 / lines.length)}
            next={() =>
              index + 1 === lines.length ? finish() : set(index + 1)
            }
          />
        </Canvas>
      </section>
      <progress
        style={{ width: "100%", accentColor: "#006748" }}
        value={index + 1}
        max={lines.length}
      />
      <p>Subtotal ₹{total}</p>
      <button onClick={finish}>Skip to checkout</button>
      <button onClick={cancel}>Continue shopping</button>
    </dialog>
  );
}

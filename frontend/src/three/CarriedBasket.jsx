import { Pack } from "./Pickup";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4, Color } from "three";

// One batch per shape, with a maximum of twelve visible packs.
function Batch({ parts }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const mesh = ref.current;
    parts.forEach(([x, y, z, w, h, d, color], i) => {
      mesh.setMatrixAt(
        i,
        new Matrix4().makeScale(w, h, d).setPosition(x, y, z),
      );
      mesh.setColorAt(i, new Color(color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts]);
  return (
    <instancedMesh
      ref={ref}
      args={[null, null, parts.length]}
      userData={{ carried: true }}
    >
      <boxGeometry />
      <meshStandardMaterial roughness={0.5} />
    </instancedMesh>
  );
}
function contents(basket, items) {
  const box = [],
    green = "#057e54",
    edge = "#0fa271",
    cream = "#ffe4a3";
  box.push([0, -0.18, 0, 1, 0.045, 0.64, green]);
  for (const s of [-1, 1]) {
    for (const y of [-0.13, 0.14]) {
      box.push(
        [0, y, 0.32 * s, 1.04, 0.078, 0.045, edge],
        [0.5 * s, y, 0, 0.045, 0.078, 0.64, edge],
      );
    }
    for (let i = -7; i <= 7; i++)
      box.push([i * 0.068, 0, 0.32 * s, 0.033, 0.27, 0.025, green]);
    for (let i = -4; i <= 4; i++)
      box.push([0.5 * s, 0, i * 0.068, 0.025, 0.27, 0.033, green]);
    box.push([s * 0.5, 0.28, 0, 0.042, 0.34, 0.044, cream]);
  }
  box.push(
    [0, 0.45, 0, 1.05, 0.046, 0.045, cream],
    [0, 0.45, 0, 0.4, 0.065, 0.065, "#173a31"],
  );
  const ids = Object.keys(basket)
    .map(Number)
    .filter((i) => basket[i] > 0 && items[i]);
  const slots = [];
  for (let layer = 0; layer < 12 && slots.length < 12; layer++)
    for (const i of ids)
      if (basket[i] > layer && slots.length < 12) slots.push(i);
  return { box, slots };
}
function trolleyFrame() {
  const bars = [],
    steel = "#becac8",
    green = "#007655";
  for (const s of [-1, 1]) {
    for (const y of [-0.22, 0.2]) {
      bars.push(
        [0, y, s * 0.416, 0.62, 0.035, 0.03, steel],
        [s * 0.29, y, 0, 0.03, 0.035, 0.85, steel],
      );
    }
    bars.push(
      [s * 0.29, -0.28, 0.4, 0.04, 0.98, 0.04, steel],
      [s * 0.29, -0.45, -0.4, 0.04, 0.64, 0.04, steel],
      [s * 0.29, -0.66, 0, 0.04, 0.04, 0.83, steel],
    );
    for (let n = -5; n <= 5; n++)
      bars.push([s * 0.29, 0, n * 0.08, 0.013, 0.42, 0.013, steel]);
    for (let n = -4; n <= 4; n++)
      bars.push([n * 0.07, 0, s * 0.416, 0.012, 0.42, 0.012, steel]);
    for (const y of [-0.08, 0.07])
      bars.push(
        [s * 0.29, y, 0, 0.015, 0.013, 0.84, steel],
        [0, y, s * 0.416, 0.59, 0.013, 0.015, steel],
      );
  }
  bars.push(
    [0, -0.22, 0, 0.59, 0.028, 0.84, "#899c98"],
    [0, 0.2, 0.415, 0.68, 0.071, 0.073, green],
    [0, 0.16, -0.417, 0.26, 0.105, 0.025, green],
  );
  return bars;
}
const frameBars = trolleyFrame();
function Wheels({ input }) {
  const axle = useRef([]);
  useFrame(() => {
    for (const wheel of axle.current)
      if (wheel) wheel.rotation.x -= (input.current.distance || 0) / 0.079;
  });
  return [-1, 1].flatMap((x) =>
    [-1, 1].map((z) => (
      <group
        key={x + ":" + z}
        position={[x * 0.28, -0.76, z * 0.4]}
        ref={(el) => {
          axle.current[x + 1 + (z + 1) / 2] = el;
        }}
      >
        <mesh rotation={[0, 0, Math.PI / 2]} userData={{ carried: true }}>
          <cylinderGeometry args={[0.079, 0.079, 0.052, 16]} />
          <meshStandardMaterial color="#283336" />
        </mesh>
        <mesh position={[x * 0.03, 0, 0]} userData={{ carried: true }}>
          <boxGeometry args={[0.01, 0.022, 0.105]} />
          <meshStandardMaterial color="#b5c6c4" />
        </mesh>
      </group>
    )),
  );
}

export default function CarriedBasket({ input, basket, items, trolley }) {
  const group = useRef(),
    phase = useRef(0),
    strength = useRef(0);
  const parts = useMemo(() => contents(basket, items), [basket, items]);
  useFrame(({ camera, invalidate }, dt) => {
    input.current.carry = group.current;
    const g = group.current,
      { distance = 0, player, back } = input.current;
    if (trolley && player) {
      const yaw = player.cartYaw ?? player.yaw;
      g.scale.setScalar(1);
      g.position.set(
        player.x - 0.88 * Math.sin(yaw),
        0.84,
        player.z - 0.88 * Math.cos(yaw),
      );
      g.rotation.set(0, yaw, 0);
      return;
    }
    phase.current += distance * 3.6;
    const goal = distance > 0.0001 ? 1 : 0;
    strength.current += (goal - strength.current) * Math.min(1, dt * 10);
    if (!goal && strength.current > 0.01) invalidate();
    const sway = Math.sin(phase.current) * strength.current,
      bob = Math.cos(phase.current * 2) * strength.current;
    if (back && player) {
      g.scale.setScalar(0.46);
      g.position.set(
        player.x + 0.43 * Math.cos(player.yaw),
        0.54 + 0.02 * bob,
        player.z - 0.43 * Math.sin(player.yaw),
      );
      g.rotation.set(0, player.yaw, 0.045 * sway, "YXZ");
      return;
    }
    const aspect = camera.aspect;
    const size = Math.min(0.089, 0.098 * aspect);
    g.scale.setScalar(size);
    g.position.set(
      0.137 * aspect - size * 0.9 + size * 0.024 * sway,
      (aspect < 1 ? -0.046 : -0.143 + size * 0.69) + size * 0.019 * bob,
      -0.205,
    );
    g.position.applyQuaternion(camera.quaternion).add(camera.position);
    g.quaternion.copy(camera.quaternion);
    g.rotateY(-Math.atan(aspect * 0.57));
    g.rotateX(0.17);
    g.rotateZ(0.035 * sway);
  });
  return (
    <group ref={group}>
      <Batch parts={trolley ? frameBars : parts.box} />
      {trolley && <Wheels input={input} />}
      <group
        rotation={[0, trolley ? Math.PI / 2 : 0, 0]}
        scale={trolley ? 0.81 : 1}
      >
        {parts.slots.map((id, n) => {
          const produce = ["fruits", "vegetables"].includes(items[id].slug);
          return (
            <group
              key={n}
              position={[
                ((n % 4) - 1.5) * 0.23,
                produce ? 0.065 : 0.023,
                (Math.floor(n / 4) - 1) * 0.19,
              ]}
              rotation={[0.1, 0.15 * Math.sin(n), 0.08 * Math.cos(n)]}
              scale={[0.89, 1.1, 0.84]}
            >
              <Pack item={items[id]} carried />
            </group>
          );
        })}
      </group>
    </group>
  );
}

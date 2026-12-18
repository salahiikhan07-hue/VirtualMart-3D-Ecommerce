import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { plan, clear } from "./Market";

const ignore = () => null;
function Door({ fixture, column, open, input }) {
  const ref = useRef();
  const [x, z, , , code] = fixture;
  useFrame(({ invalidate }, dt) => {
    const player = input.current.player;
    if (!player) return;
    const active = Math.max(-1, Math.min(1, Math.round((player.x - x) / 0.92)));
    // Separate tracks allow one panel to slide behind its neighbour.
    const slide =
      open === code && active === column ? (column === 1 ? -1 : 1) : 0;
    const target = x + (column + slide) * 0.92;
    const panel = ref.current;
    if (Math.abs(panel.position.x - target) > 0.001) {
      panel.position.x = T.MathUtils.damp(
        panel.position.x,
        target,
        11,
        Math.min(dt, 0.06),
      );
      invalidate();
    } else panel.position.x = target;
  });
  return (
    <group
      ref={ref}
      position={[x + column * 0.92, 1.12, z + 0.58 + column * 0.055]}
    >
      <mesh raycast={ignore}>
        <boxGeometry args={[0.884, 1.86, 0.009]} />
        <meshBasicMaterial
          transparent
          opacity={0.14}
          color="#91e0ff"
          depthWrite={false}
        />
      </mesh>
      <mesh raycast={ignore} position={[0.35, 0, 0.022]}>
        <boxGeometry args={[0.041, 0.71, 0.042]} />
        <meshStandardMaterial color="#162a2c" />
      </mesh>
      <mesh raycast={ignore} position={[-0.425, 0, 0]}>
        <boxGeometry args={[0.027, 1.86, 0.02]} />
        <meshStandardMaterial color="#455258" />
      </mesh>
    </group>
  );
}
export function Doors({ open, input }) {
  return plan
    .filter((f) => f[6]?.cooler)
    .map((f) =>
      [-1, 0, 1].map((c) => (
        <Door key={f[4] + c} fixture={f} column={c} open={open} input={input} />
      )),
    );
}

// Each route runs along an open aisle. Pause and turn toward the shelf at each end.
const routes = [
  [-5.9, -2, 1.06, "#be5736", "#824b34"],
  [1.7, 5.85, -3, "#5374ba", "#e6ac7e"],
  [-5.8, -2, -6.65, "#a34c83", "#bb7a54"],
  [1.95, 5.9, 5.27, "#dc9320", "#704233"],
];
export function Shoppers({ input }) {
  const mesh = useRef();
  const crowd = useMemo(
    () =>
      routes.map(([a, b, z, shirt, skin], i) => ({
        a,
        b,
        z,
        shirt,
        skin,
        x: a + (b - a) * (0.15 + i * 0.19),
        dir: i % 2 ? -1 : 1,
        wait: 0,
        step: 0,
        yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2,
      })),
    [],
  );
  const scratch = useMemo(
    () => ({
      body: new T.Matrix4(),
      local: new T.Matrix4(),
      color: new T.Color(),
      reduce: matchMedia("(prefers-reduced-motion: reduce)"),
    }),
    [],
  );
  useFrame((_, delta) => {
    const { body, local, color, reduce } = scratch,
      batch = mesh.current;
    let n = 0;
    const dt = reduce.matches ? 0 : Math.min(0.08, delta);
    function part(tone, x, y, z, w, h, d, angle = 0) {
      local.makeRotationX(angle);
      local.scale({ x: w, y: h, z: d }).setPosition(x, y, z).premultiply(body);
      batch.setMatrixAt(n, local);
      if (!batch.userData.painted) batch.setColorAt(n, color.set(tone));
      n++;
    }
    for (const person of crowd) {
      const p = input.current.player;
      const dx = person.dir * dt * 0.78;
      const blocked =
        p && Math.hypot(person.x + dx - p.x, person.z - p.z) < 1.02;
      if (person.wait > 0) {
        person.wait = Math.max(0, person.wait - dt);
        if (!person.wait) person.dir *= -1;
      } else if (!blocked && dt) {
        if (
          person.x + dx < person.a ||
          person.x + dx > person.b ||
          !clear(person.x + dx, person.z)
        )
          person.wait = 2.4;
        else {
          person.x += dx;
          person.step += dt * 5.5;
        }
      }
      person.yaw = T.MathUtils.damp(
        person.yaw,
        person.wait ? 0 : (person.dir * Math.PI) / 2,
        6,
        dt,
      );
      const gait = person.wait || blocked ? 0 : Math.sin(person.step),
        bob = 0.028 * Math.abs(gait);
      body.makeRotationY(person.yaw).setPosition(person.x, 0, person.z);
      const { skin, shirt } = person;
      part("#303b51", 0, 0.86 + bob, 0, 0.21, 0.16, 0.145);
      part(shirt, 0, 1.16 + bob, 0, 0.25, 0.375, 0.165);
      part(skin, 0, 1.47 + bob, 0, 0.08, 0.1, 0.08);
      part(skin, 0, 1.61 + bob, 0.024, 0.142, 0.18, 0.145);
      part("#402c25", 0, 1.702 + bob, -0.025, 0.154, 0.125, 0.153);
      for (const s of [-1, 1]) {
        const stride = s * gait;
        part("#242327", s * 0.055, 1.63 + bob, 0.159, 0.012, 0.015, 0.012);
        part(skin, s * 0.14, 1.59 + bob, 0.018, 0.025, 0.042, 0.027);
        part(
          "#303b51",
          s * 0.11,
          0.65 + bob,
          stride * 0.068,
          0.102,
          0.26,
          0.105,
          -stride * 0.32,
        );
        part(
          "#273246",
          s * 0.11,
          0.272 + bob,
          stride * 0.19,
          0.08,
          0.23,
          0.08,
          -stride * 0.3,
        );
        part(
          "#292a33",
          s * 0.11,
          0.071 + bob,
          0.046 + stride * 0.25,
          0.091,
          0.068,
          0.16,
        );
        const swing = s === 1 && person.wait ? -0.85 : stride * 0.32;
        part(
          shirt,
          s * 0.252,
          1.21 + bob,
          -0.142 * Math.sin(swing),
          0.078,
          0.195,
          0.082,
          swing,
        );
        part(
          skin,
          s * 0.263,
          0.94 + bob + 0.42 * (1 - Math.cos(swing)),
          -0.43 * Math.sin(swing) + 0.035,
          0.057,
          0.175,
          0.059,
          swing - 0.22,
        );
      }
      part(
        "#146456",
        -0.33,
        0.65 + bob,
        0.04 + gait * 0.14,
        0.145,
        0.138,
        0.237,
      );
      part(
        "#edb645",
        -0.33,
        0.76 + bob,
        0.1 + gait * 0.14,
        0.069,
        0.074,
        0.076,
      );
    }
    batch.count = n;
    batch.instanceMatrix.needsUpdate = true;
    if (!batch.userData.painted) {
      batch.instanceColor.needsUpdate = true;
      batch.userData.painted = true;
    }
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[null, null, routes.length * 30]}
      frustumCulled={false}
      raycast={ignore}
    >
      <sphereGeometry args={[1, 12, 9]} />
      <meshStandardMaterial roughness={0.82} />
    </instancedMesh>
  );
}

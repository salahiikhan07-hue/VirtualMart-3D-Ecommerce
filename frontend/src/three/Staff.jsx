import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { productModel } from "./productModel";

const V = (...coords) => new T.Vector3(...coords);
const up = V(0, 1, 0);
const ease = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
const uniform = "#027055",
  pants = "#223643",
  hair = "#2b1e1b",
  cream = "#fff3cf";
const skins = ["#ad6846", "#83492e", "#e1a475", "#b9805c"];

// Positions are in each worker's local frame, facing positive Z.
export function teamFor(plan) {
  const team = [];
  for (const [x, z, , , name, id, s] of plan) {
    if (id === 9)
      team.push({ x: x + 0.96, z, yaw: -Math.PI / 2, cashier: true });
    if (
      !s?.slots?.[2] ||
      s.slots[2].facings !== 2 ||
      Math.abs(s.slots[2].localY - 1.157) > 0.01 ||
      ![
        "S-pantry",
        "S-spice",
        "S-breakfast",
        "S-sweet",
        "S-snacks",
        "S-groceries",
      ].includes(s.code)
    )
      continue;
    const slot = s.slots[2];
    const along = slot.localX - 0.155,
      front = s.depthM / 2 + 0.5;
    team.push({
      x: x + Math.cos(s.yaw) * along + Math.sin(s.yaw) * front,
      z: z - Math.sin(s.yaw) * along + Math.cos(s.yaw) * front,
      yaw: s.yaw + Math.PI,
      index: slot.index,
      shelf: s.id,
      slot: slot.id,
      height: slot.localY,
    });
  }
  return team;
}

function buildTeam(team, items) {
  const root = new T.Group(),
    poses = [],
    batches = [];
  const geometries = [
    new T.SphereGeometry(1, 12, 9),
    new T.BoxGeometry(2, 2, 2),
  ];
  const material = new T.MeshStandardMaterial({ roughness: 0.73 });
  for (const geo of geometries) {
    const mesh = new T.InstancedMesh(geo, material, team.length * 60);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.count = 0;
    batches.push(mesh);
    root.add(mesh);
  }
  const packs = [];
  team.forEach(({ x, z, yaw, cashier, index, height }, i) => {
    const world = new T.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
    const skin = skins[i % 4],
      cap = i % 2 ? uniform : "#064c3e";
    function component(color, square = false) {
      const mesh = batches[Number(square)],
        id = mesh.count++;
      mesh.setColorAt(id, new T.Color(color));
      const local = new T.Matrix4();
      return (p, scale, q = new T.Quaternion()) =>
        mesh.setMatrixAt(id, local.compose(p, q, scale).premultiply(world));
    }
    function part(color, a, b, c, w, h, d, square = false) {
      component(color, square)(V(a, b, c), V(w, h, d));
    }
    function limb(color, r) {
      const place = component(color);
      return (a, b) => {
        const axis = b.clone().sub(a);
        place(
          a.clone().lerp(b, 0.5),
          V(r, axis.length() / 2 + r * 0.62, r),
          new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
        );
      };
    }
    for (const side of [-1, 1]) {
      const a = side * 0.113;
      part(pants, a, 0.48, side * 0.04, 0.098, 0.4, 0.098, true);
      part("#182425", a, 0.068, 0.055 + side * 0.04, 0.105, 0.07, 0.158);
      part("#efebd8", a, 0.028, 0.055 + side * 0.04, 0.097, 0.018, 0.134, true);
    }
    part(pants, 0, 0.87, 0, 0.205, 0.157, 0.136);
    part(uniform, 0, 1.148, 0.014, 0.248, 0.369, 0.166);
    part("#084d40", 0, 1.13, 0.126, 0.19, 0.255, 0.041, true);
    part("#d9af60", 0, 1.006, 0.17, 0.15, 0.009, 0.004, true);
    part(cream, -0.083, 1.29, 0.172, 0.069, 0.034, 0.005, true);
    part(uniform, -0.083, 1.29, 0.18, 0.043, 0.005, 0.003, true);
    part(skin, 0, 1.467, 0.038, 0.083, 0.118, 0.09);
    part(skin, 0, 1.61, 0.058, 0.141, 0.17, 0.145);
    part(hair, 0, 1.659, 0.015, 0.15, 0.155, 0.145);
    if (i % 2) part(hair, 0, 1.63, -0.125, 0.094, 0.096, 0.096);
    part(cap, 0, 1.737, 0.045, 0.162, 0.101, 0.165);
    part(cap, 0, 1.714, 0.173, 0.155, 0.018, 0.116);
    part(cream, 0, 1.756, 0.205, 0.019, 0.025, 0.005);
    part(skin, 0, 1.577, 0.202, 0.021, 0.025, 0.019);
    part("#703b32", 0, 1.528, 0.183, 0.034, 0.006, 0.007);
    for (const side of [-1, 1]) {
      part(skin, side * 0.14, 1.596, 0.039, 0.026, 0.045, 0.028);
      part(hair, side * 0.055, 1.622, 0.191, 0.012, 0.016, 0.008);
      part(hair, side * 0.056, 1.653, 0.19, 0.032, 0.006, 0.008);
    }
    if (!cashier) {
      part("#98613a", 0, 0.389, 0.305, 0.3, 0.386, 0.185, true);
      for (const side of [-1, 1])
        part("#db9a50", 0, 0.78, 0.305 + side * 0.178, 0.3, 0.053, 0.014, true);
      part(cream, 0, 0.45, 0.114, 0.119, 0.07, 0.005, true);
      part(uniform, 0, 0.45, 0.106, 0.08, 0.009, 0.004, true);
    }
    const arms = [-1, 1].map((side) => {
      const sleeve = limb(uniform, 0.085),
        forearm = limb(skin, 0.058),
        hand = component(skin);
      return (center) => {
        const shoulder = V(side * 0.214, 1.36, 0.047);
        const wrist = center.clone().add(V(side * 0.126, 0, -0.039));
        const diff = wrist.clone().sub(shoulder);
        const bend = V(side * 0.55, -1, -0.24)
          .projectOnPlane(diff)
          .normalize();
        const elbow = shoulder
          .clone()
          .lerp(wrist, 0.5)
          .addScaledVector(
            bend,
            Math.sqrt(Math.max(0.002, 0.34 ** 2 - diff.lengthSq() / 4)),
          );
        sleeve(shoulder, elbow);
        forearm(elbow, wrist);
        hand(wrist, V(0.047, 0.07, 0.065));
      };
    });
    const model = productModel(items[index ?? i % items.length]);
    const parcel = new T.Mesh(model.geometry, model.material);
    parcel.raycast = () => {};
    parcel.rotation.y = yaw + Math.PI;
    parcel.scale.setScalar(0.82);
    root.add(parcel);
    packs.push(parcel);
    const flash = cashier ? component("#ff4737", true) : null;
    poses.push((time) => {
      const t = (time * (cashier ? 0.27 : 0.2) + i * 0.321) % 1;
      const progress = ease((t - 0.12) / 0.48);
      const point = cashier
        ? V(
            -0.48 + 0.96 * progress,
            1.218 + 0.036 * Math.sin(progress * Math.PI),
            0.519,
          )
        : V(
            0,
            0.91 +
              (height - 0.03 - 0.91) * ease(progress * 1.8) +
              0.044 * Math.sin(progress * Math.PI),
            0.31 + 0.35 * ease((progress - 0.34) / 0.66),
          );
      parcel.position.copy(point).applyMatrix4(world);
      parcel.visible = !cashier || t < 0.79;
      if (flash)
        flash(
          V(0, 1.086, 0.515),
          V(0.015, 0.008, Math.abs(point.x) < 0.16 ? 0.135 : 0.001),
        );
      const returning = ease((t - 0.66) / 0.32);
      point.lerp(
        cashier ? V(-0.48, 1.218, 0.519) : V(0, 0.91, 0.31),
        returning,
      );
      point.z -= 0.115 * Math.sin(Math.PI * returning);
      point.y += 0.12 * Math.sin(Math.PI * returning);
      arms.forEach((move) => move(point));
    });
  });
  function update(t) {
    poses.forEach((fn) => fn(t));
    batches.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }
  update(0);
  return {
    root,
    update,
    dispose() {
      for (const p of packs) {
        p.geometry.dispose();
        p.material.map.dispose();
        p.material.dispose();
      }
      batches.forEach((m) => m.dispose());
      geometries.forEach((g) => g.dispose());
      material.dispose();
    },
  };
}
export default function Staff({ team, items }) {
  const crew = useMemo(() => buildTeam(team, items), [team, items]);
  const reduced = useMemo(
    () => matchMedia("(prefers-reduced-motion: reduce)"),
    [],
  );
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden && !reduced.matches) invalidate();
    }, 1000 / 24);
    return () => {
      clearInterval(timer);
      crew.dispose();
    };
  }, [crew, invalidate, reduced]);
  useFrame(() => {
    if (!reduced.matches) crew.update(performance.now() / 1000);
  });
  return <primitive object={crew.root} />;
}

import Staff, { teamFor } from "./Staff";
import { productModel } from "./productModel";
import * as T from "three";
import { useEffect, useMemo } from "react";

const fixtures = [
  [-2.1, 8.2, 1.6, 1.2, "Baskets", 8],
  [4, 8.4, 2.1, 3, "Checkout 01", 9],
  [7.6, 8.4, 2.1, 3, "Checkout 02", 9],
  [-5, 8.4, 2.1, 3, "Checkout 03", 9],
  [-8.45, 8.4, 2.1, 3, "Checkout 04", 9],
  [0, 11.9, 4, 0.1, "Entrance", 10],
  [8, 11.9, 4, 0.1, "Exit", 11],
];
export const plan = [];
let team = [];
export function configureLayout({ aisles, shelves, positions }, items) {
  const lookup = new Map(items.map((item, i) => [item.product.id, i]));
  const layout = shelves.map((s) => {
    const aisle = aisles.find((a) => a.id === s.aisleId);
    const slots = positions
      .filter((p) => p.shelfId === s.id && lookup.has(p.productId))
      .map((p) => ({ ...p, index: lookup.get(p.productId) }));
    const style = [
      "fruits",
      "vegetables",
      "groceries",
      "dairy",
      "beverages",
      "snacks",
      "personal-care",
      "household-essentials",
    ].indexOf(items[slots[0]?.index]?.slug);
    const yaw = T.MathUtils.degToRad(s.yawDegrees);
    const cos = Math.abs(Math.cos(yaw)),
      sin = Math.abs(Math.sin(yaw));
    return [
      s.originX,
      s.originZ,
      cos * s.widthM + sin * s.depthM,
      cos * s.depthM + sin * s.widthM,
      aisle?.name || s.code,
      style < 0 ? 2 : style,
      { ...s, slots, yaw },
    ];
  });
  if (!layout.some((f) => f[6].slots.length))
    throw new Error("No listed products have shelf positions.");
  // Additional displays share catalog entries with the main aisles.
  const coolers = [-8.65, -5.55, 5.55, 8.65].map((x, i) => {
    const category = i < 2 ? "beverages" : "dairy";
    const products = items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.slug === category);
    const code = "F" + (i + 1);
    const slots = products.length
      ? [-1, 0, 1].map((column, n) => ({
          index: products[((i % 2) * 3 + n) % products.length].index,
          localX: column * 0.92,
          localY: 1.157,
          localZ: 0.29,
          facings: 3,
          yawDegrees: 0,
        }))
      : [];
    return [
      x,
      -11.35,
      2.8,
      1,
      code,
      3,
      { code, cooler: true, widthM: 2.8, depthM: 1, originY: 0, yaw: 0, slots },
    ];
  });
  plan.splice(0, plan.length, ...layout, ...coolers, ...fixtures);
  team = teamFor(plan);
}
export function clear(x, z) {
  return (
    Math.abs(x) < 13.68 &&
    Math.abs(z) < 11.68 &&
    !team.some((worker) => Math.hypot(worker.x - x, worker.z - z) < 0.59) &&
    !plan.some(
      ([a, b, w, d]) =>
        Math.abs(x - a) < w / 2 + 0.32 && Math.abs(z - b) < d / 2 + 0.32,
    )
  );
}
export function nearby(x, z, yaw) {
  // Prefer the sightline, then nearby fixtures just off centre.
  let best,
    score = Infinity,
    counter,
    counterDistance = 1.85;
  const fx = -Math.sin(yaw),
    fz = -Math.cos(yaw);
  for (const fixture of plan) {
    const [a, b, w, d, , id] = fixture;
    const dx = T.MathUtils.clamp(x, a - w / 2, a + w / 2) - x;
    const dz = T.MathUtils.clamp(z, b - d / 2, b + d / 2) - z;
    const distance = Math.hypot(dx, dz);
    if (id === 9 && distance < counterDistance) {
      counter = fixture;
      counterDistance = distance;
    }
    if (distance > (id === 8 ? 1.9 : 1.65)) continue;
    const alignment = (dx * fx + dz * fz) / distance;
    const tx = (a - x) / (fx || 1e-12),
      tz = (b - z) / (fz || 1e-12);
    const hx = w / 2 / Math.abs(fx || 1e-12),
      hz = d / 2 / Math.abs(fz || 1e-12);
    const onAxis =
      Math.max(tx - hx, tz - hz, 0) <= Math.min(tx + hx, tz + hz, 2.2);
    if (!onAxis && alignment < 0.55) continue;
    const rank = distance + (onAxis ? 0 : 2 * (1 - alignment));
    if (rank < score) {
      score = rank;
      best = fixture;
    }
  }
  return best ?? counter;
}
const pine = "#075444",
  oak = "#cc904e",
  dark = "#22272a",
  ivory = "#f7f7f4";

function build(items) {
  const frame = new T.Matrix4();
  const world = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(frame);

  let sku = null;
  const units = [];
  function unit(id, x, y, z, w, h, color) {
    const u = {
      id,
      center: world(x, y, z),
      w,
      h,
      color,
      parts: [],
      hidden: false,
    };
    units.push(u);
    sku = u;
  }
  const printed = [];
  const shadow = document.createElement("canvas");
  shadow.width = shadow.height = 128;
  const ink = shadow.getContext("2d");
  for (let n = 0; n < 24; n++) {
    ink.fillStyle = "rgba(20,20,22,.020)";
    ink.fillRect(n, n, 128 - 2 * n, 128 - 2 * n);
  }
  const shade = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadow),
    transparent: true,
    depthWrite: false,
  });
  const plane = new T.PlaneGeometry();
  const root = new T.Group(),
    batches = {},
    matrix = new T.Matrix4();
  const atlas = document.createElement("canvas");
  atlas.width = 2048;
  atlas.height = 4096;
  const ctx = atlas.getContext("2d"),
    tiles = new Map(),
    positions = [],
    uv = [];
  function shape(type, x, y, z, w, h, d, color) {
    matrix.makeScale(w, h, d).setPosition(x, y, z).premultiply(frame);
    (batches[type] ??= []).push([matrix.clone(), new T.Color(color), sku]);
  }
  const box = (...a) => shape("box", ...a);
  function print(text, x, y, z, w, h, bg, angle = 0, section = null) {
    const key = text + bg + section;
    if (!tiles.has(key)) {
      const n = tiles.size;
      tiles.set(key, n);
      ctx.save();
      ctx.translate((n % 4) * 512, Math.floor(n / 4) * 128);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = "white";
      ctx.textAlign = "center";
      ctx.font = "bold 78px Arial";
      if (section !== null && section < 8) {
        ctx.fillStyle = "#ffffff30";
        ctx.fillRect(0, 0, 106, 128);
        ctx.fillStyle = "white";
        ctx.font = "bold 60px Arial";
        ctx.fillText(text, 306, 85, 380);
        if (section < 2) {
          for (const [cx, cy, r, tone] of [
            [40, 75, 27, "#ed5030"],
            [68, 75, 24, "#ffbd29"],
            [57, 58, 22, "#d93825"],
          ]) {
            ctx.fillStyle = tone;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#126c39";
          ctx.beginPath();
          ctx.ellipse(67, 31, 18, 8, -0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "white";
          ctx.fillRect(18, 99, 73, 5);
        } else ctx.fillText(String(section + 1).padStart(2, "0"), 53, 85, 90);
      } else ctx.fillText(text, 256, 91, 475);
      ctx.restore();
    }
    printed.push(sku, sku);
    const n = tiles.get(key);
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      positions.push(
        ...world(
          x + (a - 0.5) * w * Math.cos(angle),
          y + (b - 0.5) * h,
          z - (a - 0.5) * w * Math.sin(angle),
        ).toArray(),
      );
      uv.push(
        ((n % 4) * 512 + 2 + a * 508) / 2048,
        1 - (Math.floor(n / 4) * 128 + 126 - b * 124) / 4096,
      );
    }
  }
  // Rotate through the same instance batches as the shelf frames.
  function tilted(type, x, y, z, w, h, d, color, angle) {
    const base = frame.clone();
    frame
      .multiply(new T.Matrix4().makeTranslation(x, y, z))
      .multiply(new T.Matrix4().makeRotationX(angle));
    shape(type, 0, 0, 0, w, h, d, color);
    frame.copy(base);
  }

  function StoreSign(x, z, name, width = 3, y = 2.75, style = 9) {
    const color =
      [
        "#91b923",
        "#48a343",
        "#ef9921",
        "#41a2ce",
        "#208dbe",
        "#e36e36",
        "#965cb0",
        "#237ba4",
        "#05735a",
      ][style] || pine;
    box(x, y, z, width, 0.64, 0.094, color);
    box(x, y + 0.33, z, width + 0.03, 0.03, 0.11, dark);
    box(x, y - 0.33, z, width, 0.025, 0.1, "#edece6");
    for (const side of [-1, 1]) {
      box(
        x + side * width * 0.39,
        (4.46 + y) / 2,
        z,
        0.016,
        4.46 - y,
        0.016,
        dark,
      );
      print(
        name,
        x,
        y,
        z + side * 0.05,
        width,
        0.63,
        color,
        side === 1 ? 0 : Math.PI,
        style,
      );
    }
  }
  function Flooring() {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 512;
    const c = tile.getContext("2d");
    c.fillStyle = "#937c6c";
    c.fillRect(0, 0, 512, 512);
    let seed = 57;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let x = 0; x < 512; x += 128)
      for (let z = 0; z < 512; z += 128) {
        const v = Math.floor(random() * 10);
        c.fillStyle = "#f5ddc9";
        c.fillRect(x + 1, z + 1, 125, 125);
        c.fillStyle =
          "rgb(" + (236 - v) + "," + (215 - v) + "," + (197 - v) + ")";
        c.fillRect(x + 2, z + 2, 125, 125);
      }
    for (let i = 0; i < 38000; i++) {
      c.fillStyle = i % 2 ? "#ffffff18" : "#6f594509";
      c.fillRect(random() * 512, random() * 512, 2, 2);
    }
    const map = new T.CanvasTexture(tile);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(14, 12);
    map.anisotropy = 8;
    const floor = new T.Mesh(
      new T.PlaneGeometry(28, 24),
      new T.MeshLambertMaterial({ map }),
    );
    floor.rotation.x = -Math.PI / 2;
    root.add(floor);
    box(0, 0.01, 10.65, 3.8, 0.02, 2.5, pine);
  }
  function Walls() {
    for (const s of [-1, 1]) {
      box(s * 14.1, 2.4, 0, 0.2, 4.8, 24, ivory);
      box(0, 2.4, s * 12.1, 28, 4.8, 0.2, ivory);
      for (const [y, h, color] of [
        [0.21, 0.42, dark],
        [3.56, 0.6, "#e5e5df"],
        [4.4, 0.8, "#898988"],
      ]) {
        box(s * 13.98, y, 0, 0.055, h, 24, color);
        box(0, y, s * 11.98, 28, h, 0.055, color);
      }
      for (let i = -9; i <= 9; i += 6) {
        print(
          "VirtualMart",
          s * 13.94,
          3.56,
          i,
          2.45,
          0.6,
          pine,
          (-s * Math.PI) / 2,
        );
        box(s * 13.91, 2.15, i - 2.6, 0.18, 4.3, 0.32, "#b4b3ad");
        box(s * 13.9, 0.55, i - 2.6, 0.2, 1.1, 0.34, dark);
      }
    }
    box(0, 4.85, 0, 28, 0.1, 24, "#585956");
    for (let x = -10; x <= 10; x += 5)
      box(x, 4.56, 0, 0.36, 0.46, 24, "#777772");
    for (let z = -10; z <= 10; z += 4) {
      box(0, 4.57, z, 28, 0.4, 0.26, "#777772");
      box(0, 4.75, z + 0.38, 28, 0.11, 0.52, "#222529");
    }
  }
  function Lights() {
    for (let x = -12; x <= 12; x += 4) {
      for (let z = -10; z <= 10; z += 4) {
        box(x, 4.31, z, 0.13, 0.08, 2.52, ivory);
        shape("glow", x, 4.26, z, 0.11, 0.025, 2.5, "#fffefd");
      }
    }
    for (let z = -8; z < 10; z += 4) {
      box(0, 3.95, z, 27, 0.065, 0.08, dark);
      for (let x = -12; x <= 12; x += 2) {
        box(x, 4.23, z, 0.025, 0.55, 0.025, dark);
        for (const side of [-1, 1]) {
          const angle = side * 0.57;
          box(x + side * 0.2, 3.84, z, 0.04, 0.21, 0.04, dark);
          tilted(
            "jar",
            x + side * 0.2,
            3.68,
            z,
            0.17,
            0.31,
            0.17,
            "#dededb",
            angle,
          );
          tilted(
            "jar",
            x + side * 0.2,
            3.55,
            z - side * 0.084,
            0.17,
            0.035,
            0.17,
            dark,
            angle,
          );
          tilted(
            "lens",
            x + side * 0.2,
            3.532,
            z - side * 0.097,
            0.143,
            0.018,
            0.143,
            "#fff8df",
            angle,
          );
        }
      }
    }
  }
  const models = new Map();
  function Product(index, produce, displayScale = 1) {
    if (!models.has(index)) models.set(index, productModel(items[index]));
    const model = models.get(index);
    const size = produce ? 1 : displayScale * 1.01;
    unit(
      index,
      0,
      0,
      0,
      produce ? 0.21 : 0.25 * displayScale,
      produce ? 0.21 : 0.33 * displayScale,
      model.base,
    );
    const mat = frame.clone();
    if (model.fresh) {
      const n = units.length;
      mat.multiply(new T.Matrix4().makeRotationY(n * 2.37));
      mat.multiply(new T.Matrix4().makeRotationZ(0.19 * Math.sin(n * 5.7)));
    }
    const scale =
      produce && !model.fresh ? 0.61 : !produce && model.fresh ? 1.26 : size;
    mat.scale(new T.Vector3(scale, scale, scale));
    (batches["sku" + index] ??= []).push([
      mat,
      new T.Color().setScalar(0.92 + 0.08 * Math.sin(units.length * 3.72)),
      sku,
    ]);
    sku = null;
  }
  function Refrigerator(s) {
    const w = s.widthM,
      front = s.depthM / 2;
    const accent = s.code === "F1" || s.code === "F2" ? "#097b83" : "#275985";
    box(0, 1.16, -front + 0.04, w, 2.32, 0.08, dark);
    box(0, 0.09, 0, w, 0.18, 1.05, dark);
    box(0, 2.24, 0, w, 0.35, 1.06, dark);
    box(0, 2.24, front + 0.04, w - 0.06, 0.29, 0.025, accent);
    print(
      s.code +
        "  /  " +
        (s.code === "F1" || s.code === "F2" ? "Cold drinks" : "Chilled dairy"),
      -0.15,
      2.24,
      front + 0.058,
      1.86,
      0.22,
      accent,
    );
    print("4°C", 1.13, 2.24, front + 0.058, 0.38, 0.15, "#10212b");
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.92;
      for (const side of [-1, 1]) {
        box(x + side * 0.44, 1.12, front + 0.04, 0.036, 1.91, 0.065, dark);
        shape(
          "glow",
          x + side * 0.41,
          1.12,
          front + 0.04,
          0.012,
          1.85,
          0.015,
          "#c9f8ff",
        );
      }
      for (let n = 0; n < 4; n++)
        box(x, 0.04 + n * 0.027, front + 0.029, 0.76, 0.012, 0.012, "#64757c");
      shape("glow", x, 2.043, front, 0.81, 0.024, 0.06, "#e1fbff");
    }
  }

  function Department(s) {
    const { slots, widthM: w, depthM: d, code } = s;
    const clothes = code === "S-clothing",
      shoes = code === "S-footwear",
      bakery = code === "S-bakery",
      frozen = code === "S-frozen";
    const accent = clothes
      ? "#216354"
      : shoes
        ? "#273857"
        : bakery
          ? "#914a24"
          : "#12659a";
    const finish = bakery ? "#e7b677" : clothes ? "#eee1cd" : "#e4eef4";
    const origin = frame.clone();
    box(0, 0.11, 0, w, 0.21, d, accent);
    box(0, 1.13, -d / 2 + 0.05, w, 2.18, 0.1, finish);
    box(0, 2.17, 0, w, 0.12, d, accent);
    shape("glow", 0, 2.095, d / 2 - 0.12, w - 0.08, 0.024, 0.09, "#fff9e6");
    for (const sign of [-1, 1])
      box(sign * (w / 2 - 0.03), 1.15, 0, 0.06, 2, d, finish);
    if (clothes) {
      box(0, 1.8, 0.28, w, 0.038, 0.038, dark);
      // A display mannequin on a raised circular plinth at the centre of the rail.
      shape("jar", 0, 0.25, 0.24, 0.65, 0.1, 0.65, accent);
      for (const side of [-1, 1]) {
        shape("jar", 0.093 * side, 0.67, 0.24, 0.145, 0.73, 0.155, "#293852");
        shape("jar", 0.235 * side, 1.18, 0.24, 0.085, 0.54, 0.085, "#f6dfc9");
        shape("jar", 0.23 * side, 1.38, 0.24, 0.119, 0.18, 0.12, accent);
      }
      shape("jar", 0, 1.27, 0.24, 0.392, 0.56, 0.26, accent);
      shape("jar", 0, 1.6, 0.24, 0.108, 0.13, 0.106, "#edd1b0");
      shape("head", 0, 1.74, 0.24, 0.254, 0.319, 0.252, "#ffeacc");
    }
    if (frozen) {
      print("FROZEN   /   -18 °C", 0, 2.17, d / 2 + 0.01, 1.67, 0.104, accent);
      for (let i = -2; i <= 2; i++) {
        box((i * w) / 4, 1.15, d / 2, 0.04, 1.94, 0.05, accent);
        if (i < 2)
          shape(
            "frost",
            ((i + 0.5) * w) / 4,
            1.15,
            d / 2,
            w / 4 - 0.04,
            1.94,
            0.008,
            "#89dfff",
          );
      }
    }
    const rows = clothes ? [0] : [-2, -1, 0, 1, 2];
    if (!clothes)
      for (const row of rows) {
        const y = 0.16 + (row + 2) * 0.4;
        box(0, y, 0, w, 0.065, d, finish);
        box(0, y, d / 2, w, 0.064, 0.026, accent);
      }
    for (const slot of slots) {
      const { index, localX: x, localY: y, localZ: z } = slot;
      if (clothes) {
        box(x, y + 0.397, z, 0.014, 0.17, 0.014, dark);
        box(x, y + 0.298, z, 0.406, 0.028, 0.035, oak);
      }
      const tagY = clothes ? 0.63 : 0.96;
      box(x, tagY, d / 2 + 0.02, 0.93, 0.145, 0.02, accent);
      print(
        items[index][1] + "  ₹" + items[index][3],
        x,
        tagY,
        d / 2 + 0.034,
        0.9,
        0.128,
        accent,
      );
      for (const row of rows)
        for (let col = 0; col < Math.min(slot.facings, 12); col++) {
          const dx = (col - (slot.facings - 1) / 2) * (clothes ? 0.7 : 0.365);
          frame
            .copy(origin)
            .multiply(
              new T.Matrix4().makeTranslation(
                x + dx,
                y + row * 0.4 - (bakery || shoes ? 0.073 : 0),
                z,
              ),
            )
            .multiply(
              new T.Matrix4().makeRotationY(
                T.MathUtils.degToRad(slot.yawDegrees) + (shoes ? -0.25 : 0),
              ),
            );
          Product(index, false, clothes ? 2.15 : 1);
          frame.copy(origin);
        }
    }
    frame.identity();
  }

  function Shelf(s, style) {
    if (["S-clothing", "S-footwear", "S-bakery", "S-frozen"].includes(s.code))
      return Department(s);
    const { widthM: w, depthM: d, slots } = s;
    const produce = style < 2,
      fridge = style === 3;
    if (produce) {
      // Open steel trestles and two banks of shallow, tilted market crates.
      for (const side of [-1, 1]) {
        const edge = side * (d / 2 - 0.105);
        for (let i = 0; i <= 3; i++) {
          const x = (i / 3 - 0.5) * (w - 0.23);
          box(x, 0.455, edge, 0.052, 0.91, 0.052, dark);
          box(x, 0.04, edge, 0.077, 0.08, 0.077, dark);
          box(x, 0.85, 0, 0.048, 0.06, d - 0.16, dark);
        }
        box(0, 0.32, edge, w - 0.19, 0.043, 0.043, dark);
        box(0, 0.855, edge, w, 0.079, 0.063, dark);
        const slope = side * 0.18;
        const span = w / 6;
        for (let i = 0; i < 6; i++) {
          const x = (i - 2.5) * span;
          const wood =
            style === 0
              ? ["#deb582", "#edc998", "#d4a16e"][i % 3]
              : ["#679434", "#528631", "#77a342"][i % 3];
          const z = side * d * 0.25;
          tilted(
            "box",
            x,
            0.968,
            z,
            span - 0.018,
            0.065,
            d * 0.48,
            "#705039",
            slope,
          );
          for (const end of [-1, 1]) {
            tilted(
              "box",
              x + end * (span * 0.5 - 0.025),
              1.04,
              z,
              0.033,
              0.18,
              d * 0.46,
              wood,
              slope,
            );
            box(
              x,
              1.04 - end * 0.065,
              z + side * end * (d * 0.24 - 0.02),
              span - 0.018,
              0.175,
              0.04,
              wood,
            );
          }
          const contents = slots.filter(
            (slot) => Math.abs(slot.localX - x) < span / 2,
          );
          if (contents.length === 1 && tiles.size < 128) {
            const price = items[contents[0].index][3];
            const face = side * (d * 0.49 + 0.004);
            box(x, 0.97, face, 0.39, 0.11, 0.017, "#f4ecda");
            print(
              "₹" + price,
              x,
              0.97,
              face + side * 0.01,
              0.36,
              0.09,
              "#212925",
              side === 1 ? 0 : Math.PI,
            );
          }
        }
      }
    } else {
      box(0, 1, 0, w, 2, 0.1, fridge ? "#bad6de" : "#edece9");
      for (let j = 0; j < 5; j++) {
        const y = 0.16 + j * 0.4;
        box(0, y, 0, w, 0.07, d, fridge ? "#d8e6e7" : ivory);
        for (const side of [-1, 1]) {
          box(0, y, (side * d) / 2, w, 0.062, 0.025, "#babebd");
          for (const slot of slots) {
            box(
              slot.localX,
              y,
              side * (d / 2 + 0.017),
              0.22,
              0.061,
              0.012,
              "#fffef5",
            );
            box(
              slot.localX - 0.078,
              y,
              side * (d / 2 + 0.026),
              0.045,
              0.05,
              0.009,
              "#f7b034",
            );
            box(
              slot.localX + 0.012,
              y,
              side * (d / 2 + 0.026),
              0.085,
              0.013,
              0.009,
              dark,
            );
          }
        }
      }
      for (const side of [-1, 1]) box((side * w) / 2, 1, 0, 0.06, 2, d, ivory);
      if (s.cooler) Refrigerator(s);
      else if (fridge)
        for (let i = -w / 2; i <= w / 2; i++) {
          box(i, 1.13, d / 2, 0.05, 2.24, 0.08, dark);
          shape("glow", i, 2.16, d / 2, 1, 0.08, 0.1, "#eaffff");
        }
    }
    const origin = frame.clone();
    for (const slot of slots) {
      const { index, localX, localY, localZ, facings, yawDegrees } = slot;
      const sides = produce || fridge ? [1] : [1, -1];
      for (const side of sides) {
        const anchor = origin
          .clone()
          .multiply(
            new T.Matrix4().makeTranslation(localX, localY, side * localZ),
          )
          .multiply(
            new T.Matrix4().makeRotationY(
              T.MathUtils.degToRad(yawDegrees) + (side < 0 ? Math.PI : 0),
            ),
          );
        // Additional facings and display copies share the database product identity.
        for (let col = 0; col < Math.min(facings, 12); col++) {
          const dx = (col - (facings - 1) / 2) * (produce ? 0.22 : 0.31);
          for (let offset = -2; offset <= 2; offset++) {
            if (produce) {
              frame
                .copy(anchor)
                .multiply(
                  new T.Matrix4().makeTranslation(
                    dx,
                    0.057 - Math.abs(offset) * 0.039,
                    offset * 0.22,
                  ),
                );
              Product(index, true);
              if (facings === 2) {
                frame
                  .copy(anchor)
                  .multiply(
                    new T.Matrix4().makeTranslation(
                      dx * 2.67,
                      0.044 - Math.abs(offset) * 0.039,
                      offset * 0.22 + 0.065,
                    ),
                  );
                Product(index, true);
              }
            } else {
              if (
                side === 1 &&
                col === 0 &&
                offset === 0 &&
                team.some((worker) => worker.slot === slot.id)
              )
                continue;
              if (localY + offset * 0.4 < 0.18 || localY + offset * 0.4 > 2.1)
                continue;
              frame
                .copy(anchor)
                .multiply(new T.Matrix4().makeTranslation(dx, offset * 0.4, 0));
              Product(index, false);
            }
          }
        }
      }
    }
    frame.identity();
  }
  function Checkout(x, z) {
    box(x, 0.5, z, 1.2, 1, 3, pine);
    box(x, 1, z, 1.3, 0.1, 3, oak);
    box(x, 1.06, z - 0.4, 1.15, 0.04, 1.9, dark);
    box(x, 1.3, z + 0.7, 0.09, 0.5, 0.09, dark);
    box(x, 1.57, z + 0.7, 0.73, 0.45, 0.1, dark);
    print("Cashier", x, 1.57, z + 0.76, 0.66, 0.26, pine);
    box(x + 0.37, 1.08, z, 0.36, 0.013, 0.32, "#a3c8bc");
  }
  Flooring();
  Walls();
  Lights();
  if (plan.some((f) => f[6]?.code === "S-clothing")) {
    StoreSign(-10.7, 7.1, "Clothing / Shoes", 3.4, 2.98, 7);
    StoreSign(10.7, 7.1, "Bakery / Frozen", 3.4, 2.98, 5);
  }
  plan.forEach(([x, z, w, d, name, id, shelf]) => {
    if (id >= 10) {
      for (const s of [-1, 1]) {
        box(x + s, 1.4, 11.84, 1.99, 2.8, 0.08, dark);
        shape("glow", x + s, 1.45, 11.78, 1.85, 2.52, 0.04, "#d3ecf3");
        box(x + s, 1.3, 11.74, 1.9, 0.2, 0.05, pine);
      }
      StoreSign(x, 11.69, name, 4, 3.34);
      return;
    }
    const contact = new T.Mesh(plane, shade);
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(x, 0.009, z);
    contact.scale.set(w + 1.9, d + 1.3, 1);
    root.add(contact);
    if (id >= 2) box(x, 0.012, z, w + 0.04, 0.02, d + 0.04, "#795a38");
    if (shelf) frame.makeRotationY(shelf.yaw).setPosition(x, 0, z);
    if (!shelf?.cooler)
      StoreSign(
        shelf ? 0 : x,
        shelf ? 0 : z,
        name,
        id === 8 ? 1.95 : 2.75,
        id < 2 ? 2.6 : id === 2 || id === 5 ? 3.16 : 2.82,
        id,
      );
    if (shelf) {
      frame.makeRotationY(shelf.yaw).setPosition(x, shelf.originY, z);
      Shelf(shelf, id);
    } else if (id === 9) Checkout(x, z);
    else
      for (const s of [-1, 1])
        for (let j = 0; j < 8; j++) {
          sku = "collect";
          const a = x + s * 0.37,
            y = 0.16 + j * 0.115;
          box(a, y, z, 0.64, 0.2, 0.86, pine);
          for (const t of [-1, 1]) {
            box(a + t * 0.32, y + 0.11, z, 0.05, 0.05, 0.91, "#33a579");
            box(a, y + 0.11, z + t * 0.43, 0.62, 0.05, 0.05, "#33a579");
            box(a + t * 0.295, y + 0.17, z, 0.038, 0.12, 0.84, pine);
            box(a, y + 0.17, z + t * 0.4, 0.56, 0.12, 0.038, pine);
            box(a + t * 0.25, y + 0.245, z, 0.038, 0.035, 0.83, oak);
          }
          sku = null;
        }
  });
  // Each model casts a soft, batched contact shadow at its shelf surface.
  const footprint = document.createElement("canvas");
  footprint.width = footprint.height = 64;
  const paint = footprint.getContext("2d");
  const falloff = paint.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, "rgba(25,12,3,.86)");
  falloff.addColorStop(0.5, "rgba(25,12,3,.42)");
  falloff.addColorStop(1, "rgba(25,12,3,0)");
  paint.fillStyle = falloff;
  paint.fillRect(0, 0, 64, 64);
  const shadows = new T.InstancedMesh(
    plane,
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(footprint),
      transparent: true,
      depthWrite: false,
    }),
    units.length,
  );
  shadows.raycast = () => {};
  units.forEach((u, i) => {
    const m = new T.Matrix4()
      .makeRotationX(-Math.PI / 2)
      .scale(new T.Vector3(u.w * 1.55, u.w * 1.32, 1))
      .setPosition(
        u.center.x,
        u.h > 0.5 ? 0.219 : u.center.y - (u.h < 0.3 ? 0.098 : 0.159),
        u.center.z,
      );
    shadows.setMatrixAt(i, m);
    u.parts.push((hidden) => {
      shadows.setMatrixAt(
        i,
        hidden ? new T.Matrix4().makeTranslation(0, -100, 0) : m,
      );
      shadows.instanceMatrix.needsUpdate = true;
    });
  });
  root.add(shadows);
  const cube = new T.BoxGeometry();
  for (const [type, entries] of Object.entries(batches)) {
    const product = type.startsWith("sku")
      ? models.get(Number(type.slice(3)))
      : null;
    const geometry =
      type === "head"
        ? new T.SphereGeometry(0.5, 16, 12)
        : (product?.geometry ??
          (["jar", "lens"].includes(type)
            ? new T.CylinderGeometry(0.5, 0.5, 1, 12)
            : cube));
    const mesh = new T.InstancedMesh(
      geometry,
      type === "frost"
        ? new T.MeshBasicMaterial({
            transparent: true,
            depthWrite: false,
            opacity: 0.09,
          })
        : (product?.material ??
            (["glow", "lens"].includes(type)
              ? new T.MeshBasicMaterial()
              : new T.MeshLambertMaterial())),
      entries.length,
    );

    if (type === "frost") mesh.raycast = () => {};
    entries.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
      entries[i][2]?.parts?.push((hidden) => {
        mesh.setMatrixAt(
          i,
          hidden ? new T.Matrix4().makeTranslation(0, -100, 0) : m,
        );
        mesh.instanceMatrix.needsUpdate = true;
      });
    });
    if (product) {
      // Use inexpensive pick volumes for the repeated products.
      const hit = new T.InstancedMesh(cube, mesh.material, entries.length);
      entries.forEach(([, , u], i) => {
        const m = new T.Matrix4()
          .makeScale(u.w, u.h, product.fresh ? 0.21 : u.w > 0.4 ? 0.53 : 0.23)
          .setPosition(u.center);
        hit.setMatrixAt(i, m);
        u.parts.push((hidden) =>
          hit.setMatrixAt(
            i,
            hidden ? new T.Matrix4().makeTranslation(0, -100, 0) : m,
          ),
        );
      });
      hit.computeBoundingSphere();
      mesh.raycast = (raycaster, intersections) =>
        hit.raycast(raycaster, intersections);
      hit.userData.products = entries.map((entry) => entry[2]);
      mesh.addEventListener("dispose", () => hit.dispose());
    }
    mesh.userData.products = entries.map((entry) => entry[2]);
    root.add(mesh);
  }
  const map = new T.CanvasTexture(atlas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const signs = new T.Mesh(geo, new T.MeshBasicMaterial({ map }));
  signs.userData.products = printed;
  root.add(signs);
  printed.forEach((u, i) => {
    if (i % 2 || !u?.parts) return;
    const attr = geo.getAttribute("position"),
      start = i * 9,
      original = attr.array.slice(start, start + 18);
    u.parts.push((hidden) => {
      if (hidden) attr.array.fill(0, start, start + 18);
      else attr.array.set(original, start);
      attr.needsUpdate = true;
    });
  });
  root.userData.units = units;
  return root;
}
export default function Market({ basket, input, items }) {
  const model = useMemo(() => build(items), [items]);
  useEffect(() => {
    const units = model.userData.units;
    input.current.units = units;
    const groups = Object.groupBy(units, (u) => u.id);
    for (const group of Object.values(groups)) {
      const ordered = group
        .slice()
        .sort(
          (a, b) =>
            Number(b === input.current.picked) -
              Number(a === input.current.picked) ||
            Number(b.hidden) - Number(a.hidden),
        );
      const take = Math.min(group.length - 1, basket[group[0].id] || 0);
      ordered.forEach((u, index) => {
        const hide = index < take;
        if (hide !== u.hidden) {
          u.hidden = hide;
          u.parts.forEach((part) => part(hide));
        }
      });
    }
    input.current.picked = null;
    input.current.redraw?.();
  }, [basket, input, model]);
  useEffect(
    () => () =>
      model.children.forEach((m) => {
        m.dispose?.();
        m.geometry.dispose();
        m.material.map?.dispose();
        m.material.dispose();
      }),
    [model],
  );
  return (
    <>
      <hemisphereLight intensity={1.95} groundColor="#ffefdc" />
      <directionalLight position={[5, 9, 4]} intensity={1.43} />
      <primitive object={model} />
      <Staff team={team} items={items} />
    </>
  );
}

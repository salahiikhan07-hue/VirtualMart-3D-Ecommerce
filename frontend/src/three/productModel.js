import * as T from "three";

const { sin, cos, PI, pow, abs, sqrt } = Math,
  tau = 2 * PI;
const tints = {
  0: "#d92925",
  1: "#447832",
  22: "#ff9810",
  23: "#97c239",
  24: "#fed332",
  25: "#b81724",
  26: "#ec3821",
  27: "#37a53b",
  28: "#ffc415",
  29: "#78aa27",
  30: "#ffda37",
  31: "#f77c19",
};
const brand = [
  "#007064",
  "#37699c",
  "#a32843",
  "#247bad",
  "#f18108",
  "#ca3c19",
  "#a74472",
  "#076691",
  "#008483",
  "#ba571e",
  "#872535",
  "#3553a2",
  "#108a88",
  "#31854a",
  "#ad1227",
  "#ec8013",
  "#e0730a",
  "#72304e",
  "#227078",
  "#075691",
  "#06796f",
  "#229692",
];
const plastic = {
  54: "#f4af19",
  55: "#c03517",
  56: "#af773e",
  57: "#9b4627",
  58: "#43392f",
  59: "#aea34c",
  62: "#ed9312",
  63: "#cc8845",
  64: "#902345",
  65: "#562c1c",
  3: "#fff9dc",
  4: "#ffa41a",
  6: "#e38794",
  7: "#10979c",
  11: "#fffbe6",
  12: "#fffcf3",
  13: "#9bbf35",
  14: "#401d12",
  15: "#ffb316",
  20: "#1593a3",
  21: "#85c965",
  33: "#f6b818",
  37: "#f1faf3",
  42: "#639e43",
  44: "#fff3e4",
  46: "#60aa44",
};
function generator(seed) {
  let n = seed + 128;
  return () => {
    n = (1664525 * n + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
function skin(id, item, kind, base, detail) {
  const canvas = document.createElement("canvas");
  const fruit = kind === "fresh";
  canvas.width = detail ? 1024 : fruit ? 256 : 512;
  canvas.height = canvas.width / 2;
  const c = canvas.getContext("2d"),
    rand = generator(id);
  c.scale(canvas.width / 1024, canvas.height / 512);
  const rect = (color, x, y, w, h) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const oval = (color, x, y, a, b, angle = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, a, b, angle, 0, tau);
    c.fill();
  };
  rect(base, 0, 0, 1024, 512);
  if (fruit) {
    for (let i = 0; i < 320; i++) {
      const x = rand() * 1024,
        y = rand() * 512;
      const g = c.createRadialGradient(x, y, 0, x, y, 62);
      g.addColorStop(0, rand() < 0.5 ? "#ffcc4636" : "#42140513");
      g.addColorStop(1, "transparent");
      oval(g, x, y, 62, 62);
    }
    if (id === 25 || id === 23) {
      for (let i = 0; i < 260; i++)
        oval(
          id === 25 ? "#ffe3950d" : "#fcffbe14",
          rand() * 1024,
          rand() * 512,
          rand() * 6,
          rand() * 170,
          rand() * 0.08,
        );
    }
    const n = [22, 24, 29].includes(id) ? 11500 : 2600;
    for (let i = 0; i < n; i++) {
      const x = rand() * 1024,
        y = rand() * 512,
        r = rand() * 1.7 + 0.4;
      oval("#47220344", x, y, r, r);
      oval("#fff6c562", x, y + 1.1, r * 0.67, r * 0.64);
    }
    if (id === 0)
      for (let j = 0; j < 11; j++) {
        const count = 8 + Math.round(15 * sin(((j + 1) * PI) / 12));
        for (let i = 0; i < count; i++) {
          const x = ((i + 0.5 * (j % 2) + 0.25 * rand()) * 1024) / count,
            y = 55 + 40 * j + rand() * 9;
          oval("#72060988", x, y, 9, 12);
          oval("#ffaf5877", x, y + 4, 7, 10);
          oval("#fcd98a", x, y - 1, 4, 7, -0.15);
        }
      }
    if (id === 31)
      for (let i = 0; i < 115; i++)
        rect(
          "#8e30053d",
          rand() * 1024,
          rand() * 512,
          rand() * 95,
          1 + rand() * 2,
        );
  } else {
    const accent = brand[id % brand.length],
      light = "#fff7db";
    const bag = kind === "pouch",
      paper = kind === "box" || kind === "roll";
    if (bag || paper) {
      rect(accent, 0, 0, 1024, 512);
      for (let i = 0; i < 32; i++)
        oval("#ffffff12", rand() * 1024, rand() * 512, 38, 38);
      for (const y of [0, 480]) {
        rect("#24110036", 0, y, 1024, 32);
        for (let k = 0; k < 8; k++) rect("#ffffff4a", 0, y + k * 4, 1024, 1);
      }
    }
    const top = bag || paper ? 65 : 145,
      h = bag || paper ? 380 : 245;
    rect(accent, 0, top, 1024, h);
    for (const y of [top + 5, top + h - 10]) rect("#ffe490", 0, y, 1024, 4);
    c.save();
    c.translate(512, top);
    c.scale(1, h / 330);
    for (let i = 0; i < 18; i++) {
      c.save();
      c.translate(0, 218);
      c.rotate((i * tau) / 18);
      rect("#ffffff0c", 0, 0, 22, 160);
      c.restore();
    }
    oval(light, 0, 51, 74, 28);
    c.textAlign = "center";
    c.fillStyle = "#075a3d";
    c.font = "bold 21px Georgia";
    c.fillText("VirtualMart", 0, 58, 126);
    const words = item[1].split(" ");
    c.shadowColor = "#33190085";
    c.shadowOffsetY = 3;
    c.fillStyle = "#fffdf0";
    c.font = "bold 50px Georgia";
    if (words.length > 1) {
      c.fillText(words[0], 0, 121, 258);
      c.fillText(words.slice(1).join(" "), 0, 167, 252);
    } else c.fillText(item[1], 0, 144, 245);
    c.shadowOffsetY = 0;
    const food = item.slug === "snacks" || item.slug === "groceries";
    if (kind === "jar") {
      oval("#fff4d9", 0, 225, 72, 42);
      for (let k = 0; k < 46; k++)
        oval(
          base,
          rand() * 104 - 52,
          rand() * 42 + 202,
          rand() * 7 + 5,
          rand() * 6 + 4,
          rand() * 3,
        );
    } else if (id >= 66 && id <= 71) {
      for (const x of [-43, 37]) {
        oval("#844114", x, 231, 49, 43);
        oval("#efae57", x, 225, 49, 43);
        for (let j = 0; j < 12; j++)
          oval("#68391c", x + rand() * 56 - 28, rand() * 50 + 199, 5, 5);
      }
    } else if (id === 9) {
      for (let i = 0; i < 15; i++) {
        c.save();
        c.translate(rand() * 144 - 72, rand() * 50 + 200);
        c.rotate(rand() * PI);
        rect("#bc6714", -26, -8, 52, 16);
        rect("#ffe09c", -26, -6, 52, 8);
        oval("#944411", 24, 0, 4, 7);
        c.restore();
      }
    } else if (food) {
      oval("#38130044", 0, 255, 107, 24);
      for (let i = 0; i < 22; i++) {
        const x = rand() * 140 - 70,
          y = 202 + rand() * 51,
          a = rand() * PI;
        const rice = [2, 8, 10, 32, 48, 49, 50, 51, 52, 53, 60, 61].includes(
            id,
          ),
          r = rice ? 14 : 35;
        oval("#ac5516", x, y + 3, r, r * 0.53, a);
        oval(rice ? "#ffeabd" : "#ffbf39", x, y, r, r * 0.5, a);
        oval("#fff7b887", x, y - 3, r * 0.8, r * 0.31, a);
      }
    } else {
      oval("#fff7db", 0, 225, 52, 50);
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        oval(
          [4, 15].includes(id) ? "#ffa819" : id === 13 ? "#89c834" : "#54ab8a",
          cos(a) * 24,
          225 + sin(a) * 24,
          20,
          8,
          a,
        );
      }
    }
    c.fillStyle = light;
    c.font = "bold 22px Arial";
    c.fillText(item[2], 0, 307, 170);
    c.restore();
    rect(light, 55, top + 25, 174, h - 50);
    for (let i = 0; i < 9; i++)
      rect("#403423", 68, top + 40 + i * 9, 75 + rand() * 70, 2);
    for (let x = 72; x < 211; x += 4)
      rect("#23211d", x, top + h - 90, rand() * 3 + 1, 48);
  }
  // Reserve an unprinted swatch for stems, caps and other vertex-coloured parts.
  rect("#ffffff", 0, 0, 24, 24);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Build all parts of one product into a single indexed surface for instancing.
export function productModel(item, detail = false) {
  const code = item.product.sku;
  const id = /^VM-\d+$/.test(code)
    ? Number(code.slice(3))
    : 100 + ([...code].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 100);
  const fresh = ["fruits", "vegetables"].includes(item.slug);
  const kind = fresh
    ? "fresh"
    : [54, 55, 56, 57, 58, 59, 62, 63, 64, 65].includes(id)
      ? "jar"
      : id === 47
        ? "roll"
        : [35, 84, 85].includes(id)
          ? "tub"
          : id in plastic ||
              ([
                "beverages",
                "dairy",
                "personal-care",
                "household-essentials",
              ].includes(item.slug) &&
                ![34, 36, 38, 41, 43, 45, 60, 61, 66, 68, 69, 71].includes(id))
            ? "bottle"
            : [34, 36, 38, 41, 43, 45].includes(id)
              ? "box"
              : "pouch";
  const base = tints[id] || plastic[id] || brand[id % brand.length],
    rand = generator(id);
  const pos = [],
    uv = [],
    colors = [],
    tri = [];
  const N = detail ? 64 : 24;
  function grid(cols, rows, point, tint = null) {
    const start = pos.length / 3,
      rgb = new T.Color(tint || "white");
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const u = i / cols,
          v = j / rows,
          a = (u - 0.5) * tau;
        const [x, y, z, b = 1, texV = v, texU = u] = point(a, v, u, j);
        pos.push(x, y, z);
        colors.push(rgb.r * b, rgb.g * b, rgb.b * b);
        uv.push(
          ...(tint
            ? [0.011, 0.977]
            : [texU, Math.max(0.004, Math.min(0.945, texV))]),
        );
        if (i && j) {
          const k = start + j * (cols + 1) + i;
          tri.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
        }
      }
  }
  function blob(x, y, z, w, h, d, color, n = 8, noise = 0) {
    grid(
      n,
      Math.max(4, Math.ceil(n / 2)),
      (a, v) => {
        const r = sin(v * PI) * (1 + noise * rand());
        return [
          x + w * r * sin(a),
          y - h * cos(v * PI),
          z + d * r * cos(a),
          (0.55 + 0.45 * v) * (1 - noise * rand()),
        ];
      },
      color,
    );
  }
  function stem(p, q, r, tip, color) {
    const axis = q.clone().sub(p).normalize(),
      side = new T.Vector3(0, 0, 1);
    if (abs(axis.z) > 0.9) side.set(1, 0, 0);
    const right = axis.clone().cross(side).normalize();
    side.crossVectors(right, axis);
    grid(
      10,
      3,
      (a, v) => {
        const t = [74, 75, 83].includes(id) ? Math.min(1, v * 1.5) : v;
        const s = v === 1 ? 0 : r + (tip - r) * t;
        return [
          ...p
            .clone()
            .lerp(q, t)
            .addScaledVector(right, s * sin(a))
            .addScaledVector(side, s * cos(a))
            .toArray(),
          0.68 + 0.32 * v,
        ];
      },
      color,
    );
  }
  const V = (...xyz) => new T.Vector3(...xyz);
  function leaf(angle, y, len, width, lift) {
    grid(
      6,
      9,
      (_, v, u) => {
        const w = (2 * u - 1) * width * pow(sin(PI * v), 0.78);
        const d = v * len;
        return [
          sin(angle) * d + cos(angle) * w,
          y + lift * v + 0.012 * sin(PI * v) - abs(w) * 0.38,
          cos(angle) * d - sin(angle) * w,
          0.57 + v * 0.4 + (u === 0.5 ? 0.28 : 0),
        ];
      },
      "#509527",
    );
  }
  if (item.slug === "footwear") {
    const upper = ["#dc583a", "#28569a", "#208067", "#333948"][id % 4];
    for (const side of [-1, 1]) {
      const z = side * 0.062;
      blob(0, -0.064, z, 0.147, 0.03, 0.052, "#292e34", 16);
      blob(0, -0.049, z, 0.151, 0.032, 0.055, "#fffaed", 18);
      blob(0.008, -0.021, z, 0.136, 0.041, 0.052, upper, 16);
      blob(-0.052, 0.012, z, 0.085, 0.063, 0.052, upper, 16);
      blob(-0.085, 0.06, z, 0.043, 0.015, 0.036, "#222a37", 14);
      for (let k = 0; k < 4; k++) {
        const x = -0.028 + 0.021 * k,
          y = 0.07 - 0.012 * k;
        stem(
          V(x, y, z - 0.034),
          V(x + 0.01, y, z + 0.034),
          0.004,
          0.004,
          "#faf8df",
        );
      }
      for (const s of [-1, 1])
        stem(
          V(-0.053, -0.018, z + s * 0.05),
          V(-0.018, 0.032, z + s * 0.05),
          0.009,
          0.007,
          "#fff3cb",
        );
    }
  } else if (item.slug === "bakery") {
    if (id === 81) {
      for (let i = -4; i <= 4; i++) {
        const r = 0.063 - 0.008 * abs(i);
        blob(
          i * 0.031,
          -0.02 - 0.005 * abs(i),
          i * i * 0.005,
          r * 0.68,
          r,
          r,
          i % 2 ? "#c76b20" : "#ed9f3d",
          14,
          0.04,
        );
      }
    } else if (id === 82) {
      for (const glaze of [false, true])
        grid(
          32,
          14,
          (a, v) => {
            const b = v * PI * (glaze ? 1 : 2),
              r = 0.085 + 0.046 * cos(b);
            return [
              r * cos(a),
              -0.026 + 0.046 * sin(b) + (glaze ? 0.006 : 0),
              r * sin(a),
            ];
          },
          glaze ? "#502219" : "#d78b41",
        );
      for (let i = 0; i < 22; i++)
        blob(
          0.09 * cos(i),
          0.026,
          0.09 * sin(i),
          0.005,
          0.003,
          0.008,
          i % 2 ? "#ffd77d" : "#faafa7",
          6,
        );
    } else if (id === 83) {
      for (let i = 0; i < 5; i++)
        stem(
          V(0, -0.078 + i * 0.03, 0),
          V(0, -0.046 + i * 0.03, 0),
          0.123,
          0.123,
          i % 2 ? "#ffecd8" : "#d94b66",
        );
      blob(0, 0.07, 0, 0.126, 0.016, 0.126, "#fff4df", 24);
      for (let i = 0; i < 10; i++)
        blob(
          0.09 * cos((i * PI) / 5),
          0.098,
          0.09 * sin((i * PI) / 5),
          0.02,
          0.023,
          0.02,
          i % 2 ? "#c42631" : "#fff4e9",
          12,
        );
    } else {
      blob(0, -0.02, 0, 0.141, 0.093, 0.115, "#cb7426", 22, 0.045);
      for (let i = -1; i <= 1; i++)
        blob(
          0.058 * i,
          0.071 - 0.009 * abs(i),
          0,
          0.012,
          0.006,
          0.048,
          "#ffda90",
          12,
        );
    }
  } else if (item.slug === "clothing" && (id === 74 || id === 75)) {
    const fabric = id === 74 ? "#58606c" : "#28538b";
    for (const s of [-1, 1]) {
      stem(
        V(0.032 * s, 0.105, 0),
        V(0.047 * s, -0.15, 0),
        0.043,
        0.031,
        fabric,
      );
      stem(
        V(0.071 * s, 0.106, 0),
        V(0.078 * s, -0.148, 0),
        0.0016,
        0.0016,
        "#daaa71",
      );
      blob(0.034 * s, 0.132, 0.016, 0.031, 0.011, 0.017, fabric);
    }
    blob(0, 0.102, 0, 0.078, 0.047, 0.044, fabric, 18);
    blob(0, 0.12, 0.044, 0.008, 0.008, 0.005, "#ddba6d");
  } else if (
    ["clothing", "apparel", "fashion", "clothes"].includes(item.slug)
  ) {
    // A draped fabric shell with cut sleeves and a ribbed neck.
    const cloth =
      id === 72 ? "#007761" : id === 73 ? "#374b96" : brand[id % brand.length];
    for (const face of [-1, 1]) {
      grid(
        32,
        24,
        (_, v, u) => {
          const x = (u - 0.5) * 2,
            neck = Math.max(0, 1 - abs(x) * 3);
          const folds =
            0.004 * sin(14 * x + v * 2) + 0.003 * cos(23 * x - 3 * v);
          return [
            x * (0.087 + 0.009 * cos(v * 5)),
            (v - 0.5) * 0.292 -
              v * (0.032 * abs(x) + neck * neck * (face > 0 ? 0.046 : 0.012)),
            face * (0.017 + 0.026 * (1 - x * x) + folds),
            0.8 + 0.12 * sin(x * 14 + v * 2),
          ];
        },
        cloth,
      );
    }
    for (const side of [-1, 1]) {
      stem(
        V(side * 0.066, 0.075, 0),
        V(side * 0.124, 0.008, 0),
        0.048,
        0.04,
        cloth,
      );
      stem(
        V(side * 0.107, 0.028, 0),
        V(side * 0.116, 0.018, 0),
        0.04,
        0.04,
        "#efe8d5",
      );
    }
    grid(
      32,
      5,
      (a, v) => [
        0.033 * sin(a),
        0.144 - 0.045 * Math.max(0, cos(a)) ** 2 - 0.012 * v,
        0.044 * cos(a),
      ],
      "#fff2d3",
    );
    blob(0, -0.146, 0, 0.097, 0.004, 0.043, cloth, 22);
  } else if (fresh) {
    if (id === 30) {
      for (let i = 0; i < 3; i++) {
        const z = (i - 1) * 0.05;
        grid(12, 18, (a, v) => {
          const t = (v - 0.5) * 2,
            r =
              0.027 *
              pow(Math.max(0, sin(v * PI)), 0.29) *
              (1 + 0.05 * cos(5 * a));
          return [
            0.104 * t,
            -0.066 + (0.089 - i * 0.012) * t * t + r * sin(a) + i * 0.016,
            z + r * cos(a),
            0.8 + rand() * 0.2,
          ];
        });
        for (const side of [-1, 1])
          blob(
            0.102 * side,
            0.023 + i * 0.004,
            z,
            0.009,
            0.011,
            0.01,
            side < 0 ? "#695023" : "#908334",
          );
      }
    } else if (id === 1) {
      stem(V(0, -0.099, 0), V(0, 0.04, 0), 0.031, 0.04, "#a2c875");
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4,
          r = 0.069 * sqrt(i / 10),
          x = r * sin(a),
          z = r * cos(a),
          y = 0.081 - r * 0.72;
        stem(V(0, -0.066, 0), V(x, y, z), 0.013, 0.021, "#84a94a");
        blob(x, y, z, 0.043, 0.041, 0.042, "#317332", detail ? 18 : 10, 0.19);
        for (let j = 0; j < (detail ? 80 : 13); j++) {
          const b = rand() * tau,
            t = rand() * 1.65,
            s = detail ? 0.007 : 0.012;
          blob(
            x + 0.04 * cos(b) * sin(t),
            y + 0.038 * cos(t),
            z + 0.04 * sin(b) * sin(t),
            s,
            s,
            s,
            j % 2 ? "#477c31" : "#488d40",
            detail ? 6 : 4,
            0.18,
          );
        }
      }
    } else if (id === 31) {
      grid(N, 20, (a, v) => {
        const r = 0.045 * pow(v, 0.7) * (v === 1 ? 0 : 1 + 0.04 * sin(55 * v));
        return [
          r * sin(a) + 0.013 * sin(PI * v),
          -0.102 + 0.176 * v,
          r * cos(a),
        ];
      });
      for (let i = 0; i < 8; i++) leaf(i * 2.4, 0.061, 0.05, 0.012, 0.057);
    } else {
      const apple = [23, 25].includes(id),
        pepper = [27, 28].includes(id);
      grid(N, detail ? 48 : 18, (a, v) => {
        const t = PI * v,
          s = sin(t),
          h = -cos(t);
        let r = 0.101 * s,
          y = 0.101 * h;
        if (apple) {
          r *= 1 + 0.115 * h + 0.03 * cos(5 * a) * h * h;
          y = 0.098 * h - 0.034 * h * pow(abs(h), 10) + 0.004 * cos(5 * a) * s;
        } else if (id === 0) {
          r *= 0.84 + 0.34 * h;
          y = 0.1 * h - 0.012 * pow(v, 8);
        } else if (pepper) {
          r = 0.088 * pow(s, 0.57) * (1 + 0.115 * cos(4 * a)) * (1 + 0.1 * h);
          y = 0.099 * h - 0.026 * pow(h, 9) + 0.009 * s * cos(a * 4);
        } else if (id === 26) {
          r *= 1 + 0.042 * cos(7 * a);
          y = 0.087 * h - 0.019 * pow(h, 11);
        } else if (id === 24 || id === 29) {
          r *= 0.87;
          y = 0.094 * h + 0.02 * pow(h, 13);
        }
        return [
          r * sin(a),
          y,
          r * cos(a),
          0.66 + 0.34 * v + 0.04 * sin(a * 8) * s,
        ];
      });
      if (apple || pepper || id === 26) {
        stem(
          V(0, 0.059, 0),
          V(0.016, 0.12, 0.009),
          pepper ? 0.019 : 0.007,
          pepper ? 0.013 : 0.005,
          apple ? "#60361a" : "#447627",
        );
      }
      if (id === 0 || id === 26)
        for (let i = 0; i < 8; i++)
          leaf((i * tau) / 8, id === 0 ? 0.09 : 0.075, 0.074, 0.017, -0.017);
      else if (!pepper) leaf(1.23, apple ? 0.098 : 0.1, 0.079, 0.024, 0.024);
    }
  } else if (kind === "pouch" || kind === "box") {
    const bag = kind === "pouch";
    grid(detail ? 64 : 24, bag ? (detail ? 40 : 18) : 8, (a, v, u) => {
      const x = sin(a),
        z = cos(a),
        edge = abs(2 * v - 1),
        seal = edge > 0.895;
      const curve = (q, p) => Math.sign(q) * pow(abs(q), p);
      const ripple = sin(80 * u + v * 4) * 0.005 * edge * edge;
      const w = bag ? 0.113 + 0.014 * edge : 0.12;
      const d = bag
        ? seal
          ? 0.007
          : 0.081 * pow(sin(v * PI), 0.56) + ripple
        : 0.082;
      return [
        curve(x, bag ? 0.6 : 0.21) * w,
        (v - 0.5) * 0.32 + (bag && edge === 1 ? 0.0015 * cos(120 * u) : 0),
        curve(z, bag ? 0.72 : 0.21) * d,
        seal ? 0.73 : 0.98,
        v,
        z >= 0
          ? 0.5 + curve(x, bag ? 0.6 : 0.21) * 0.193
          : u < 0.5
            ? u * 1.228
            : 1 - (1 - u) * 1.228,
      ];
    });
    for (const side of [-1, 1])
      grid(
        24,
        1,
        (a, v, u) => [
          (bag ? 0.127 : 0.12) *
            Math.sign(sin(a)) *
            pow(abs(sin(a)), bag ? 0.6 : 0.21) *
            v,
          (0.16 + (bag ? 0.0015 * cos(120 * u) : 0)) * side,
          (bag ? 0.007 : 0.082) *
            Math.sign(cos(a)) *
            pow(abs(cos(a)), bag ? 0.72 : 0.21) *
            v,
        ],
        base,
      );
  } else {
    const pump = [6, 21, 44].includes(id),
      soda = [13, 14].includes(id);
    const r = soda ? 0.071 : id === 7 ? 0.103 : 0.087,
      top = pump ? 0.085 : 0.132;
    const profile =
      kind === "jar"
        ? [
            [0, -0.16],
            [0.072, -0.16],
            [0.084, -0.149],
            [0.084, 0.062],
            [0.069, 0.082],
            [0.069, 0.101],
            [0, 0.101],
          ]
        : kind === "tub"
          ? [
              [0, -0.16],
              [0.083, -0.16],
              [0.104, 0.054],
              [0.112, 0.058],
              [0.112, 0.079],
              [0, 0.079],
            ]
          : kind === "roll"
            ? [
                [0, -0.16],
                [0.095, -0.16],
                [0.098, 0.14],
                [0.09, 0.15],
                [0.035, 0.15],
                [0.032, 0.1],
                [0, 0.1],
              ]
            : [
                [0, -0.16],
                [r * 0.84, -0.16],
                [r, -0.148],
                [r, -0.13],
                [r * 0.97, -0.124],
                [r, -0.12],
                [r, 0.04],
                [r * 0.98, 0.053],
                [r * 0.88, 0.069],
                [r * 0.54, top - 0.022],
                [0.032, top - 0.013],
                [0.032, top],
                [0, top],
              ];
    function turn(points, tint, ridges = 0) {
      grid(
        ridges ? 64 : N,
        points.length - 1,
        (a, v, u, j) => {
          const [radius, y] = points[j],
            rad = radius * (1 + ridges * cos(32 * a));
          return [
            sin(a) * rad,
            y,
            cos(a) * rad,
            0.76 + 0.24 * v,
            (y + 0.16) / (kind === "tub" ? 0.245 : 0.32),
          ];
        },
        tint,
      );
    }
    turn(profile, null);
    if (kind === "jar") {
      turn(
        [
          [0, 0.093],
          [0.076, 0.093],
          [0.076, 0.128],
          [0.072, 0.131],
          [0, 0.131],
        ],
        id % 2 ? "#342c25" : "#e8be60",
        0.018,
      );
    }
    if (kind === "bottle") {
      turn(
        [
          [0, top - 0.009],
          [0.038, top - 0.009],
          [0.038, top + 0.022],
          [0.036, top + 0.025],
          [0, top + 0.025],
        ],
        id === 3 ? "#225fa3" : "#f8e5af",
        0.021,
      );
      if (pump) {
        turn(
          [
            [0.014, top],
            [0.014, 0.14],
            [0, 0.14],
          ],
          "#273c36",
        );
        stem(V(-0.025, 0.14, 0), V(0.07, 0.14, 0), 0.016, 0.012, "#273c36");
      }
    }
  }
  const geometry = new T.BufferGeometry();
  for (const [name, arr, size] of [
    ["position", pos, 3],
    ["color", colors, 3],
    ["uv", uv, 2],
  ])
    geometry.setAttribute(name, new T.Float32BufferAttribute(arr, size));
  geometry.setIndex(tri);
  geometry.computeVertexNormals();
  const map = skin(id, item, kind, base, detail);
  const material = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    roughness: fresh ? 0.49 : kind === "bottle" ? 0.25 : 0.42,
    metalness: kind === "pouch" ? 0.14 : 0,
  });
  if (detail) {
    material.bumpMap = map;
    material.bumpScale = fresh ? 0.0016 : 0.00032;
  }
  return { geometry, material, base, fresh };
}

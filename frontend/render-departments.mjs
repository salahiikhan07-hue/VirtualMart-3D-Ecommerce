import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { mkdir, writeFile, readFile } from "node:fs/promises";
const sql = await readFile("../database/seeds/003_departments.sql", "utf8");
const rows = [
  ...sql.matchAll(/^\('(VM-\d+)','([^']+)',.*?,\d,'([^']+)','([^']+)',\d+,/gm),
].map(([, sku, slug, name, pack]) => ({ sku, slug, name, pack }));
if (rows.length !== 16) throw Error("Invalid department rows");
const server = await createServer({
  configFile: false,
  server: { host: "127.0.0.1", port: 0 },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto(
    "http://127.0.0.1:" + server.httpServer.address().port + "/index.html",
  );
  const results = await page.evaluate(async (rows) => {
    const { productModel } = await import("/src/three/productModel.js");
    const T = await import("/node_modules/three/build/three.module.js");
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(400, 400);
    const camera = new T.OrthographicCamera(-0.2, 0.2, 0.2, -0.2, 0.01, 10);
    return rows.map(({ sku, slug, name, pack }) => {
      const scene = new T.Scene();
      const { geometry, material } = productModel(
        Object.assign([slug, name, pack], { product: { sku }, slug }),
        true,
      );
      const obj = new T.Mesh(geometry, material);
      const light = new T.DirectionalLight(0xfff5ea, 2.4);
      light.position.set(2, 4, 4);
      scene.add(obj, light, new T.HemisphereLight(0xffffff, 0xffebe1, 2.2));
      const low = ["footwear", "bakery"].includes(slug);
      camera.position.set(low ? 0.4 : 0.18, low ? 0.72 : 0.16, 1);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      const img = renderer.domElement.toDataURL("image/webp", 0.94);
      geometry.dispose();
      material.map.dispose();
      material.dispose();
      return img.split(",")[1];
    });
  }, rows);
  await mkdir("public/departments", { recursive: true });
  for (const [i, data] of results.entries())
    await writeFile(
      "public/departments/" + rows[i].sku + ".webp",
      Buffer.from(data, "base64"),
    );
  console.log(results.length, "thumbnails");
} finally {
  await browser.close();
  await server.close();
}

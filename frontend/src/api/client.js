import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: import.meta.env.PROD ? 90000 : 12000,
});
export const token = () => sessionStorage.getItem("vm-token");
export function logout(expired = false) {
  sessionStorage.removeItem("vm-token");
  sessionStorage.removeItem("vm-held");
  location.replace(expired ? "/login?expired=1" : "/");
}
api.interceptors.request.use((config) => {
  if (token() && !config.anonymous)
    config.headers.Authorization = "Bearer " + token();
  return config;
});
api.interceptors.response.use(
  (response) => {
    if (
      response.status !== 204 &&
      (response.data == null || typeof response.data !== "object")
    )
      throw new Error("The API returned an empty or invalid response.");
    return response.data;
  },
  (error) => {
    if (error.response?.status === 401 && token() && !error.config?.anonymous)
      logout(true);
    const body = error.response?.data;
    const message = !error.response
      ? "Cannot reach VirtualMart. Check the server and your connection."
      : error.response.status >= 500
        ? "The store service is unavailable. Please retry."
        : body?.errors?.join(", ") ||
          body?.detail ||
          body?.title ||
          "Request failed. Please retry.";
    return Promise.reject(
      Object.assign(new Error(message), { status: error.response?.status }),
    );
  },
);
export async function catalog() {
  const [categories, first] = await Promise.all([
    api.get("/categories"),
    api.get("/products", { params: { size: 100 } }),
  ]);
  if (!Array.isArray(categories) || !Array.isArray(first.content))
    throw new Error("Invalid catalogue response.");
  const products = [...first.content];
  for (let page = 1; page < first.totalPages; page++)
    products.push(
      ...(await api.get("/products", { params: { size: 100, page } })).content,
    );
  products.sort((a, b) => a.sku.localeCompare(b.sku));
  const palette = [
    "#fff0ec",
    "#edf6e7",
    "#fcf3df",
    "#edf5fc",
    "#fff2de",
    "#fff7dc",
    "#fceef4",
    "#e8f7f3",
  ];
  const byCategory = new Map(categories.map((c) => [c.id, c]));
  // Preserve existing component tuple fields while retaining the complete API record.
  const items = products.map((p, i) => {
    const cat = byCategory.get(p.categoryId);
    if (!cat) throw new Error("A product category is unavailable.");
    return Object.assign(
      [
        cat.name,
        p.name,
        p.packSize,
        p.price,
        palette[i % 8],
        p.mrp > p.price ? p.mrp : undefined,
      ],
      { product: p, slug: cat.slug },
    );
  });
  const departments = categories
    .map((c) => ({
      name: c.name,
      index: items.findIndex((item) => item.product.categoryId === c.id),
    }))
    .filter((c) => c.index >= 0)
    .sort((a, b) => a.index - b.index);
  return { items, departments };
}
export async function layout() {
  const [aisles, shelves, positions] = await Promise.all(
    ["aisles", "shelves", "positions"].map((p) => api.get("/store/" + p)),
  );
  if (
    ![aisles, shelves, positions].every(Array.isArray) ||
    !shelves.length ||
    !positions.length
  )
    throw new Error("No supermarket layout is available.");
  return { aisles, shelves, positions };
}
export function decodeCart(cart, items) {
  const ids = new Map(items.map((p, i) => [p.product.id, i]));
  const result = {};
  for (const row of cart.items) {
    const index = ids.get(row.productId);
    if (index === undefined)
      throw new Error(
        "A basket product is no longer listed. Refresh the catalogue.",
      );
    result[index] = row.quantity;
  }
  return result;
}
export function saveCart(cart, items, basket) {
  const lines = Object.entries(basket).map(([index, quantity]) => ({
    productId: items[index].product.id,
    quantity,
  }));
  return api.put("/cart", {
    cartId: cart.id,
    version: cart.version,
    items: lines,
  });
}
export async function authenticate(register, data, items, guest) {
  const session = await api.post(
    register ? "/auth/register" : "/auth/login",
    data,
    { anonymous: true },
  );
  const headers = { Authorization: "Bearer " + session.accessToken };
  const cart = await api.get("/cart", { headers, anonymous: true });
  if (Object.keys(guest).length) {
    const merged = decodeCart(cart, items);
    for (const [i, n] of Object.entries(guest))
      merged[i] = Math.min(
        items[i].product.stockQuantity,
        (merged[i] || 0) + n,
      );
    const lines = Object.entries(merged)
      .filter(([, n]) => n > 0)
      .map(([i, quantity]) => ({ productId: items[i].product.id, quantity }));
    await api.put(
      "/cart",
      { cartId: cart.id, version: cart.version, items: lines },
      { headers, anonymous: true },
    );
    localStorage.removeItem("vm-basket");
  }
  sessionStorage.setItem("vm-token", session.accessToken);
}

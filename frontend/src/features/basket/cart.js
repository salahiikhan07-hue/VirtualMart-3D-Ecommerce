// Keep multiplication and sums in integer paise.
export const freeAt = 500;
export const deliveryFee = 40;
export const limit = (id, items) =>
  Math.max(0, Math.min(9999, items[id]?.product?.stockQuantity ?? 0));
export const money = (value) => "₹" + value.toLocaleString("en-IN");
export function normalize(raw, items) {
  const result = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return result;
  items.forEach((_, id) => {
    const n = raw[id];
    if (Number.isSafeInteger(n) && n > 0) {
      const valid = Math.min(limit(id, items), n);
      if (valid) result[id] = valid;
    }
  });
  return result;
}
export function updateCart(current, items, id, delta) {
  if (
    !Number.isInteger(id) ||
    !items[id] ||
    !Number.isSafeInteger(delta) ||
    delta === 0
  )
    return current;
  const qty = (current[id] || 0) + delta;
  if (qty < 0 || (delta > 0 && qty > limit(id, items))) return current;
  const next = { ...current };
  if (qty) next[id] = qty;
  else delete next[id];
  return next;
}
export function summarize(basket, items) {
  let count = 0,
    mrp = 0,
    total = 0;
  const rows = Object.keys(basket)
    .map(Number)
    .map((id) => {
      const qty = basket[id],
        [, name, unit, price, , original = price] = items[id];
      count += qty;
      mrp += qty * Math.round(original * 100);
      total += qty * Math.round(price * 100);
      return {
        id,
        name,
        unit,
        qty,
        price,
        original,
        amount: (qty * Math.round(price * 100)) / 100,
      };
    });
  mrp /= 100;
  total /= 100;
  const delivery = count && total < freeAt ? deliveryFee : 0;
  return {
    rows,
    count,
    mrp,
    discount: Math.round((mrp - total) * 100) / 100,
    total,
    delivery,
    payable: (Math.round(total * 100) + delivery * 100) / 100,
  };
}

const key = "vm-basket";
const skuKey = (item) =>
  /^VM-\d+$/.test(item.product.sku)
    ? String(Number(item.product.sku.slice(3)))
    : "sku:" + item.product.sku;
export const guestCart = {
  load(items) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "{}");
      return normalize(
        Object.fromEntries(items.map((item, i) => [i, raw[skuKey(item)]])),
        items,
      );
    } catch {
      return {};
    }
  },
  save(basket, items) {
    localStorage.setItem(
      key,
      JSON.stringify(
        Object.fromEntries(
          Object.entries(basket).map(([i, n]) => [skuKey(items[i]), n]),
        ),
      ),
    );
  },
};

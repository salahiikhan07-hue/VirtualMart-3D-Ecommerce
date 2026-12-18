// Search a row using the store's raycast feedback rather than assuming the SKU at a pixel.
export async function aim(page, name, y, from, to) {
  for (let x = from; x <= to; x += 8) {
    await page.mouse.move(x, y);
    await page.waitForTimeout(155);
    if (
      (await page.locator(".vmTarget").allTextContents()).some((t) =>
        t.startsWith(name + " ·"),
      )
    )
      return { x, y };
  }
  throw new Error("No visible " + name + " on expected shelf");
}

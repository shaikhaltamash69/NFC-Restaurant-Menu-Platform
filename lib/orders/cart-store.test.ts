import { describe, expect, it } from "vitest";
import { addOrderCartEntry, ORDER_CART_MAX_LINES, ORDER_CART_MAX_QUANTITY, ORDER_CART_TTL_MS, orderCartLineKey, readOrderCart, setOrderCartQuantity, writeOrderCart, type OrderCartEntry, type OrderCartStorage } from "./cart-store";

class MemoryStorage implements OrderCartStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}
const itemId = "10000000-0000-4000-8000-000000000001";
const variantId = "20000000-0000-4000-8000-000000000001";
const addonId = "30000000-0000-4000-8000-000000000001";
const entry: OrderCartEntry = { itemId, variantId, addonIds: [addonId], qty: 2 };
const slug = "sample-cafe";

describe("order cart store", () => {
  it("persists only menu identifiers and quantities under the restaurant slug", () => {
    const storage = new MemoryStorage();
    expect(writeOrderCart(storage, slug, [entry], 1000)).toBe(true);
    const raw = storage.getItem(`tapmenu:order-cart:${slug}`)!;
    const saved = JSON.parse(raw) as { version: number; expiresAt: number; lines: Record<string, unknown>[] };
    expect(saved.expiresAt).toBe(1000 + ORDER_CART_TTL_MS);
    expect(saved.lines).toEqual([{ itemId, variantId, addonIds: [addonId], qty: 2 }]);
    expect(Object.keys(saved.lines[0]).sort()).toEqual(["addonIds", "itemId", "qty", "variantId"]);
    expect(readOrderCart(storage, slug, 1001)).toEqual([entry]);
    expect(readOrderCart(storage, "another-cafe", 1001)).toEqual([]);
  });

  it("expires and removes carts after twelve hours", () => {
    const storage = new MemoryStorage();
    writeOrderCart(storage, slug, [entry], 1000);
    expect(readOrderCart(storage, slug, 1000 + ORDER_CART_TTL_MS - 1)).toEqual([entry]);
    expect(readOrderCart(storage, slug, 1000 + ORDER_CART_TTL_MS)).toEqual([]);
    expect(storage.getItem(`tapmenu:order-cart:${slug}`)).toBeNull();
  });

  it("clears malformed or tampered identifiers instead of restoring them", () => {
    const storage = new MemoryStorage();
    storage.setItem(`tapmenu:order-cart:${slug}`, JSON.stringify({ version: 1, expiresAt: 9999, lines: [{ itemId: "someone-elses-id", addonIds: [], qty: 1 }] }));
    expect(readOrderCart(storage, slug, 1000)).toEqual([]);
    expect(storage.getItem(`tapmenu:order-cart:${slug}`)).toBeNull();
  });

  it("coalesces identical selections, caps quantity, removes zero quantity and respects the line limit", () => {
    const added = addOrderCartEntry([entry], { itemId, variantId, addonIds: [addonId] });
    expect(added[0].qty).toBe(3);
    expect(setOrderCartQuantity(added, orderCartLineKey(entry), ORDER_CART_MAX_QUANTITY + 10)[0].qty).toBe(ORDER_CART_MAX_QUANTITY);
    expect(setOrderCartQuantity(added, orderCartLineKey(entry), 0)).toEqual([]);
    const full = Array.from({ length: ORDER_CART_MAX_LINES }, (_, index) => ({ itemId: `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`, addonIds: [], qty: 1 }));
    expect(addOrderCartEntry(full, { itemId: "90000000-0000-4000-8000-000000000001", addonIds: [] })).toHaveLength(ORDER_CART_MAX_LINES);
    expect(writeOrderCart(new MemoryStorage(), slug, [...full, entry])).toBe(false);
  });
});

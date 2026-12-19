export const ORDER_CART_TTL_MS = 12 * 60 * 60 * 1000;
export const ORDER_CART_MAX_LINES = 30;
export const ORDER_CART_MAX_QUANTITY = 20;

export type OrderCartEntry = {
  itemId: string;
  variantId?: string;
  addonIds: string[];
  qty: number;
};
export interface OrderCartStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const storageKey = (slug: string) => `tapmenu:order-cart:${slug}`;

export function orderCartLineKey(entry: Pick<OrderCartEntry, "itemId" | "variantId" | "addonIds">) {
  return `${entry.itemId}:${entry.variantId ?? ""}:${[...entry.addonIds].sort().join(",")}`;
}

function validEntry(value: unknown): value is OrderCartEntry {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  const allowed = new Set(["itemId", "variantId", "addonIds", "qty"]);
  if (Object.keys(row).some((key) => !allowed.has(key))) return false;
  return typeof row.itemId === "string" && uuidPattern.test(row.itemId) &&
    (row.variantId === undefined || (typeof row.variantId === "string" && uuidPattern.test(row.variantId))) &&
    Array.isArray(row.addonIds) && row.addonIds.length <= 20 && row.addonIds.every((id) => typeof id === "string" && uuidPattern.test(id)) &&
    new Set(row.addonIds).size === row.addonIds.length &&
    Number.isInteger(row.qty) && Number(row.qty) >= 1 && Number(row.qty) <= ORDER_CART_MAX_QUANTITY;
}

export function addOrderCartEntry(entries: OrderCartEntry[], entry: Omit<OrderCartEntry, "qty">): OrderCartEntry[] {
  if (!validEntry({ ...entry, qty: 1 })) return entries;
  const key = orderCartLineKey(entry);
  const index = entries.findIndex((line) => orderCartLineKey(line) === key);
  if (index >= 0) return entries.map((line, i) => i === index ? { ...line, qty: Math.min(ORDER_CART_MAX_QUANTITY, line.qty + 1) } : line);
  if (entries.length >= ORDER_CART_MAX_LINES) return entries;
  return [...entries, { itemId: entry.itemId, ...(entry.variantId ? { variantId: entry.variantId } : {}), addonIds: [...entry.addonIds], qty: 1 }];
}

export function setOrderCartQuantity(entries: OrderCartEntry[], key: string, quantity: number): OrderCartEntry[] {
  if (!Number.isInteger(quantity) || quantity < 0) return entries;
  if (quantity === 0) return entries.filter((line) => orderCartLineKey(line) !== key);
  return entries.map((line) => orderCartLineKey(line) === key ? { ...line, qty: Math.min(ORDER_CART_MAX_QUANTITY, quantity) } : line);
}

export function readOrderCart(storage: OrderCartStorage, slug: string, now = Date.now()): OrderCartEntry[] {
  const key = storageKey(slug);
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid cart data");
    const value = parsed as Record<string, unknown>;
    if (value.version !== 1 || !Number.isFinite(value.expiresAt) || Number(value.expiresAt) <= now ||
        !Array.isArray(value.lines) || value.lines.length > ORDER_CART_MAX_LINES || !value.lines.every(validEntry)) {
      storage.removeItem(key);
      return [];
    }
    const lines = value.lines as OrderCartEntry[];
    if (new Set(lines.map(orderCartLineKey)).size !== lines.length) {
      storage.removeItem(key);
      return [];
    }
    return lines.map((line) => ({ itemId: line.itemId, ...(line.variantId ? { variantId: line.variantId } : {}), addonIds: [...line.addonIds], qty: line.qty }));
  } catch {
    try { storage.removeItem(key); } catch { /* storage may be unavailable */ }
    return [];
  }
}

export function writeOrderCart(storage: OrderCartStorage, slug: string, lines: OrderCartEntry[], now = Date.now()): boolean {
  const key = storageKey(slug);
  if (lines.length > ORDER_CART_MAX_LINES || !lines.every(validEntry) || new Set(lines.map(orderCartLineKey)).size !== lines.length) return false;
  const safeLines = lines.map((line) => ({ itemId: line.itemId, ...(line.variantId ? { variantId: line.variantId } : {}), addonIds: [...line.addonIds], qty: line.qty }));
  try {
    if (!safeLines.length) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify({ version: 1, expiresAt: now + ORDER_CART_TTL_MS, lines: safeLines }));
    return true;
  } catch { return false; }
}

import { priceOrder, type OrderLineInput } from "@/lib/orders/pricing";
import type { MenuItem, Offer } from "@/types/database";

export type CartLanguage = "en" | "hi" | "mr";
export type CartDisplayLine = {
  key: string;
  itemId: string;
  name: string;
  variantLabel: string | null;
  addonLabels: string[];
  qty: number;
  unitPricePaise: number | null;
  lineTotalPaise: number | null;
  unavailable: boolean;
};

export function getCartDisplayLines(entries: OrderLineInput[], items: MenuItem[], offers: Offer[], language: CartLanguage = "en"): CartDisplayLine[] {
  return entries.map((entry) => {
    const item = items.find((candidate) => candidate.id === entry.itemId);
    const variant = item?.variants?.find((candidate) => candidate.id === entry.variantId);
    const addons = item?.addons?.filter((addon) => entry.addonIds?.includes(addon.id)) ?? [];
    const name = item ? (language !== "en" && item.name_i18n?.[language] ? item.name_i18n[language] : item.name) : "Unavailable item";
    const key = `${entry.itemId}:${entry.variantId ?? ""}:${[...(entry.addonIds ?? [])].sort().join(",")}`;
    try {
      const priced = priceOrder([entry], items, offers).lines[0];
      return { key, itemId: entry.itemId, name, variantLabel: variant?.label ?? null,
        addonLabels: addons.map((addon) => addon.label),
        qty: entry.qty, unitPricePaise: priced.unitPricePaise, lineTotalPaise: priced.lineTotalPaise, unavailable: false };
    } catch {
      return { key, itemId: entry.itemId, name, variantLabel: variant?.label ?? null,
        addonLabels: addons.map((addon) => addon.label), qty: entry.qty, unitPricePaise: null, lineTotalPaise: null, unavailable: true };
    }
  });
}

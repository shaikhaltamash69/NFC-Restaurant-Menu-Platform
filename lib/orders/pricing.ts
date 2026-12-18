import { computeItemPrice } from "@/lib/pricing";
import { toPaise } from "@/lib/money";
import type { MenuItem, Offer } from "@/types/database";

export interface OrderLineInput {
  itemId: string;
  variantId?: string;
  addonIds?: string[];
  qty: number;
}

export interface PricedOrderLine {
  menuItemId: string;
  nameSnapshot: string;
  variantSnapshot: string | null;
  addonsSnapshot: Array<{ id: string; label: string; unitPricePaise: number }>;
  unitPricePaise: number;
  qty: number;
  lineTotalPaise: number;
}

export interface PricedOrder {
  lines: PricedOrderLine[];
  subtotalPaise: number;
  discountPaise: number;
  totalPaise: number;
}

export class OrderPricingError extends Error {
  constructor(message: string, readonly code: "invalid_line" | "unknown_item" | "unavailable" | "unknown_variant" | "unknown_addon") {
    super(message);
    this.name = "OrderPricingError";
  }
}

/** All prices are selected from the current database menu, never client input. */
export function priceOrder(
  lines: OrderLineInput[],
  menuSnapshot: Pick<MenuItem, "id" | "category_id" | "name" | "base_price" | "is_available" | "is_visible" | "status" | "variants" | "addons">[],
  activeOffers: Offer[],
  now: Date = new Date(),
): PricedOrder {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 30) {
    throw new OrderPricingError("Order must contain 1 to 30 lines", "invalid_line");
  }

  let subtotalPaise = 0;
  let discountPaise = 0;
  const pricedLines = lines.map((line) => {
    if (!Number.isInteger(line.qty) || line.qty < 1 || line.qty > 20 || (line.addonIds?.length ?? 0) > 20) {
      throw new OrderPricingError("Invalid item quantity or add-on count", "invalid_line");
    }
    const item = menuSnapshot.find((candidate) => candidate.id === line.itemId);
    if (!item) throw new OrderPricingError("Unknown menu item", "unknown_item");
    if (!item.is_available || !item.is_visible || item.status !== "published") {
      throw new OrderPricingError("Menu item is unavailable", "unavailable");
    }

    const variant = line.variantId ? item.variants?.find((candidate) => candidate.id === line.variantId) : undefined;
    if (line.variantId && (!variant || variant.item_id !== item.id)) {
      throw new OrderPricingError("Unknown item variant", "unknown_variant");
    }
    const uniqueAddonIds = [...new Set(line.addonIds ?? [])];
    if (uniqueAddonIds.length !== (line.addonIds?.length ?? 0)) {
      throw new OrderPricingError("Duplicate add-on", "unknown_addon");
    }
    const addons = uniqueAddonIds.map((id) => {
      const addon = item.addons?.find((candidate) => candidate.id === id && candidate.item_id === item.id);
      if (!addon) throw new OrderPricingError("Unknown item add-on", "unknown_addon");
      return { id: addon.id, label: addon.label, unitPricePaise: toPaise(addon.price) };
    });

    const basePrice = variant ? Number(variant.price) : Number(item.base_price);
    if (!Number.isFinite(basePrice) || basePrice < 0) throw new OrderPricingError("Invalid menu price", "invalid_line");
    // Match the existing menu behavior: choose the best single offer on the
    // selected item/variant price, then add undiscounted add-ons.
    const priced = computeItemPrice(basePrice, item.id, item.category_id, activeOffers, now);
    const basePaise = toPaise(basePrice);
    const discountedBasePaise = toPaise(priced.final);
    const unitPricePaise = discountedBasePaise + addons.reduce((sum, addon) => sum + addon.unitPricePaise, 0);
    const lineTotalPaise = unitPricePaise * line.qty;
    subtotalPaise += (basePaise + addons.reduce((sum, addon) => sum + addon.unitPricePaise, 0)) * line.qty;
    discountPaise += (basePaise - discountedBasePaise) * line.qty;

    return {
      menuItemId: item.id,
      nameSnapshot: item.name,
      variantSnapshot: variant?.label ?? null,
      addonsSnapshot: addons,
      unitPricePaise,
      qty: line.qty,
      lineTotalPaise,
    };
  });

  const totalPaise = subtotalPaise - discountPaise;
  if (![subtotalPaise, discountPaise, totalPaise].every(Number.isSafeInteger) || totalPaise < 0) {
    throw new OrderPricingError("Order total is outside the supported range", "invalid_line");
  }
  return { lines: pricedLines, subtotalPaise, discountPaise, totalPaise };
}

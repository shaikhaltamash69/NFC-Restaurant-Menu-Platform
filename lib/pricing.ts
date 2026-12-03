import type { DailySpecial, Offer } from "@/types/database";

export interface PricedResult {
  original: number;
  final: number;
  savings: number;
  label: string | null;
  offerId: string | null;
}

export function isOfferActiveAt(offer: Offer, now: Date = new Date()): boolean {
  if (!offer.is_active) return false;
  const start = new Date(offer.starts_at).getTime();
  const end = new Date(offer.ends_at).getTime();
  const current = now.getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return current >= start && current <= end;
}

export function isSpecialActiveAt(
  special: DailySpecial,
  now: Date = new Date()
): boolean {
  if (special.expires_at) {
    const exp = new Date(special.expires_at).getTime();
    if (!Number.isNaN(exp) && now.getTime() > exp) {
      return false;
    }
  }
  if (special.valid_date) {
    // Compare YYYY-MM-DD in IST (+05:30) or local date if no expires_at
    const istDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    if (!special.expires_at && special.valid_date < istDate) {
      return false;
    }
  }
  return true;
}

export function offerMatchesItem(
  offer: Offer,
  itemId: string,
  categoryId: string
): boolean {
  if (offer.scope === "all") return true;
  const targets = offer.targets ?? [];
  if (offer.scope === "category") {
    return targets.some((t) => t.category_id === categoryId);
  }
  if (offer.scope === "items") {
    return targets.some((t) => t.item_id === itemId);
  }
  return false;
}

export function formatOfferBadge(offer: Offer): string {
  if (offer.discount_type === "percent") {
    const pct = Math.round(Number(offer.discount_value) * 100) / 100;
    return `${pct}% OFF`;
  }
  const flat = Math.round(Number(offer.discount_value) * 100) / 100;
  return `₹${flat} OFF`;
}

/**
 * Computes the best single active offer for a given base price, itemId, and categoryId.
 * Offers do not stack in v1; the offer yielding the highest rupee saving wins.
 */
export function computeItemPrice(
  basePrice: number,
  itemId: string,
  categoryId: string,
  offers: Offer[],
  now: Date = new Date()
): PricedResult {
  const original = Math.max(0, Number(basePrice) || 0);
  let bestFinal = original;
  let bestSavings = 0;
  let bestLabel: string | null = null;
  let bestOfferId: string | null = null;

  for (const offer of offers) {
    if (!isOfferActiveAt(offer, now)) continue;
    if (!offerMatchesItem(offer, itemId, categoryId)) continue;

    const val = Math.max(0, Number(offer.discount_value) || 0);
    let candidateFinal = original;

    if (offer.discount_type === "percent") {
      const clampedPct = Math.min(100, val);
      candidateFinal = Math.round(original * (1 - clampedPct / 100) * 100) / 100;
    } else if (offer.discount_type === "flat") {
      candidateFinal = Math.max(0, Math.round((original - val) * 100) / 100);
    }

    const savings = Math.round((original - candidateFinal) * 100) / 100;
    if (savings > bestSavings) {
      bestSavings = savings;
      bestFinal = candidateFinal;
      bestLabel = formatOfferBadge(offer);
      bestOfferId = offer.id;
    }
  }

  return {
    original,
    final: bestFinal,
    savings: bestSavings,
    label: bestLabel,
    offerId: bestOfferId,
  };
}

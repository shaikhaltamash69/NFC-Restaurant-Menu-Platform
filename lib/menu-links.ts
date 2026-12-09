import { normalizeTel, whatsappHref } from "@/lib/phone";

export type RestaurantContact = {
  name: string;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  google_maps_url?: string | null;
  instagram_url?: string | null;
  website_url?: string | null;
};

export function safeHttpUrl(value?: string | null): string | null {
  const input = value?.trim();
  if (!input) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function getRestaurantLinks(restaurant: RestaurantContact) {
  const location = [restaurant.address, restaurant.city].filter(Boolean).join(", ");
  const directions = safeHttpUrl(restaurant.google_maps_url) ??
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${restaurant.name} ${location}`.trim())}`;
  const phone = normalizeTel(restaurant.phone);
  const whatsapp = whatsappHref(restaurant.whatsapp);
  return [
    ...(directions ? [{ label: "Directions", href: directions, external: true }] : []),
    ...(phone ? [{ label: "Call", href: `tel:${phone}`, external: false }] : []),
    ...(whatsapp ? [{ label: "WhatsApp", href: whatsapp, external: true }] : []),
    ...(safeHttpUrl(restaurant.instagram_url) ? [{ label: "Instagram", href: safeHttpUrl(restaurant.instagram_url)!, external: true }] : []),
    ...(safeHttpUrl(restaurant.website_url) ? [{ label: "Website", href: safeHttpUrl(restaurant.website_url)!, external: true }] : []),
  ];
}

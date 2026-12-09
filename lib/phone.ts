/** Normalize an Indian or international phone number for a WhatsApp URL. */
export function normalizeWhatsApp(raw: string | null | undefined, defaultCountry = "91"): string | null {
  const digits = (raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return null;

  const country = defaultCountry.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `${country}${digits}` : digits;
  return /^\d{10,15}$/.test(normalized) ? normalized : null;
}

/** Normalize a phone number to an E.164 tel: target. */
export function normalizeTel(raw: string | null | undefined): string | null {
  const digits = normalizeWhatsApp(raw);
  return digits ? `+${digits}` : null;
}

export function whatsappHref(raw: string | null | undefined, message?: string): string | null {
  const digits = normalizeWhatsApp(raw);
  if (!digits) return null;
  const url = new URL(`https://wa.me/${digits}`);
  if (message) url.searchParams.set("text", message);
  return url.toString();
}

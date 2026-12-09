export interface ProfileHintInput {
  name: string;
  address?: string | null;
  city?: string | null;
  instagramUrl?: string | null;
  websiteUrl?: string | null;
}

function compact(value: string): string {
  return value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function businessIdentity(value: string | null | undefined, instagram: boolean): string | null {
  const input = value?.trim();
  if (!input) return null;
  const candidate = instagram && input.startsWith("@")
    ? `https://instagram.com/${input.slice(1)}`
    : /^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (instagram && /(^|\.)instagram\.com$/i.test(url.hostname)) {
      return compact(url.pathname.split("/").filter(Boolean)[0] ?? "");
    }
    return compact(url.hostname.replace(/^www\./i, "").split(".")[0] ?? "");
  } catch {
    return null;
  }
}

function identityLooksDifferent(name: string, identity: string | null): boolean {
  if (!identity) return false;
  const generic = new Set(["the", "cafe", "restaurant", "hotel", "food", "kitchen", "house"]);
  const terms = name.toLowerCase().split(/[^a-z0-9]+/).filter((term) => term.length >= 3 && !generic.has(term));
  return terms.length > 0 && !terms.some((term) => identity.includes(term));
}

export function getProfileHints(input: ProfileHintInput): string[] {
  const hints: string[] = [];
  const city = compact(input.city?.trim() ?? "");
  if (city && !compact(input.address?.trim() ?? "").includes(city)) {
    hints.push(`The city "${input.city}" is not in the address. Check that guests can find the restaurant.`);
  }
  if (identityLooksDifferent(input.name, businessIdentity(input.instagramUrl, true))) {
    hints.push("The Instagram account name may belong to a different business. Double-check the link.");
  }
  if (identityLooksDifferent(input.name, businessIdentity(input.websiteUrl, false))) {
    hints.push("The website name may belong to a different business. Double-check the link.");
  }
  return hints;
}

import { z } from "zod";

export function normalizeSocialUrlInput(value: unknown, instagramHandle = false): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (instagramHandle) {
    const handle = trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
    if (/^[A-Za-z0-9._]{1,30}$/.test(handle)) return `https://instagram.com/${handle}`;
  }
  return /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function isHttpUrl(value: string): boolean {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
export function socialUrlSchema(instagramHandle = false) {
  return z.preprocess(
    (value) => normalizeSocialUrlInput(value, instagramHandle),
    z.string().url().or(z.literal("")).refine(isHttpUrl, "Use an http:// or https:// URL.")
  );
}

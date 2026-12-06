import { z } from "zod";

export function stripControlCharacters(value: unknown): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim() : "";
}

export function normalizePhone(value: unknown): string | null {
  const raw = stripControlCharacters(value);
  if (!raw) return null;
  const normalized = `${raw.startsWith("+") ? "+" : ""}${raw.replace(/\D/g, "")}`;
  return normalized || null;
}

const cleanText = (max: number, min = 0) => z.preprocess(
  stripControlCharacters,
  z.string().min(min).max(max),
);

export const accessRequestSchema = z.object({
  name: cleanText(120, 2),
  email: z.preprocess(
    (value) => stripControlCharacters(value).toLowerCase(),
    z.string().email().max(254),
  ),
  phone: z.preprocess(normalizePhone, z.string().regex(/^\+?\d{7,15}$/).nullable()),
  restaurantName: cleanText(140, 2),
  city: cleanText(100),
  message: cleanText(1000),
  website: cleanText(200),
});

export type AccessRequestInput = z.infer<typeof accessRequestSchema>;

export interface ExistingRequest {
  status: string;
  createdAt: Date | string;
}

export function shouldUpdateRecentRequest(existing: ExistingRequest | null, now = Date.now()): boolean {
  if (!existing || existing.status !== "new") return false;
  const createdAt = new Date(existing.createdAt).getTime();
  return Number.isFinite(createdAt) && createdAt >= now - 24 * 60 * 60 * 1000;
}

export interface AccessProfile {
  id: string;
  email: string | null;
  role: string;
  hasMembership: boolean;
  hasLogin: boolean;
}

export interface AccessProfileFlags {
  withoutAccess: boolean;
  duplicateEmail: boolean;
  noLogin: boolean;
  matchingProfiles: Array<{ id: string; role: string }>;
}

export function getAccessProfileFlags(profile: AccessProfile, profiles: AccessProfile[]): AccessProfileFlags {
  const matchingProfiles = profile.email
    ? profiles.filter((candidate) => candidate.email?.toLowerCase() === profile.email?.toLowerCase())
      .map(({ id, role }) => ({ id, role }))
    : [];
  return {
    withoutAccess: profile.role === "pending" || (["owner", "staff"].includes(profile.role) && !profile.hasMembership),
    duplicateEmail: matchingProfiles.length > 1,
    noLogin: !profile.hasLogin,
    matchingProfiles,
  };
}

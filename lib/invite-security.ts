import { createHash, timingSafeEqual } from "node:crypto";

export interface InviteCredential {
  email: string;
  token_hash: string;
  expires_at: Date | string;
  used_at: Date | string | null;
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isInviteCredentialValid(
  invite: InviteCredential | null | undefined,
  token: string | null | undefined,
  now: number = Date.now()
): invite is InviteCredential {
  if (!invite || !token || invite.used_at !== null) return false;

  const expiresAt = new Date(invite.expires_at).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;

  if (!/^[a-f0-9]{64}$/i.test(invite.token_hash)) return false;
  const expectedHash = Buffer.from(invite.token_hash, "hex");
  const actualHash = Buffer.from(hashInviteToken(token), "hex");
  return expectedHash.length === actualHash.length && timingSafeEqual(expectedHash, actualHash);
}

export function isInviteSignupAllowed({
  method,
  pathname,
  cookieToken,
  submittedEmail,
  invite,
  now,
}: {
  method: string;
  pathname: string;
  cookieToken?: string | null;
  submittedEmail?: string | null;
  invite?: InviteCredential | null;
  now?: number;
}): boolean {
  const isSignup =
    method.toUpperCase() === "POST" &&
    (pathname === "/api/auth/sign-up" || pathname.startsWith("/api/auth/sign-up/"));

  if (!isSignup) return true;
  if (!submittedEmail || !isInviteCredentialValid(invite, cookieToken, now)) {
    return false;
  }

  return invite.email.trim().toLowerCase() === submittedEmail.trim().toLowerCase();
}

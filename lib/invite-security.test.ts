import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  hashInviteToken,
  isInviteCredentialValid,
  isInviteSignupAllowed,
} from "./invite-security";

const token = "test-invite-token";
const now = Date.UTC(2026, 0, 1);
const validInvite = {
  email: "owner@example.com",
  token_hash: hashInviteToken(token),
  expires_at: new Date(now + 60_000).toISOString(),
  used_at: null,
};

describe("invite token security", () => {
  it("stores only a SHA-256 hex digest", () => {
    expect(hashInviteToken(token)).toBe(
      createHash("sha256").update(token, "utf8").digest("hex")
    );
    expect(hashInviteToken(token)).toHaveLength(64);
  });

  it("accepts only matching, unexpired, unused credentials", () => {
    expect(isInviteCredentialValid(validInvite, token, now)).toBe(true);
    expect(isInviteCredentialValid(validInvite, "wrong-token", now)).toBe(false);
    expect(
      isInviteCredentialValid(
        { ...validInvite, expires_at: new Date(now).toISOString() },
        token,
        now
      )
    ).toBe(false);
    expect(isInviteCredentialValid({ ...validInvite, used_at: new Date(now) }, token, now)).toBe(
      false
    );
    expect(isInviteCredentialValid(null, token, now)).toBe(false);
  });

  it("blocks signup requests without a valid invite cookie and exact invite email", () => {
    const base = {
      method: "POST",
      pathname: "/api/auth/sign-up/email",
      submittedEmail: "OWNER@example.com",
      invite: validInvite,
      now,
    };
    expect(isInviteSignupAllowed({ ...base, cookieToken: token })).toBe(true);
    expect(isInviteSignupAllowed({ ...base, cookieToken: null })).toBe(false);
    expect(isInviteSignupAllowed({ ...base, cookieToken: "wrong-token" })).toBe(false);
    expect(isInviteSignupAllowed({ ...base, cookieToken: token, submittedEmail: "other@example.com" })).toBe(
      false
    );
  });

  it("does not block unrelated auth requests", () => {
    expect(
      isInviteSignupAllowed({
        method: "POST",
        pathname: "/api/auth/sign-in/email",
      })
    ).toBe(true);
    expect(
      isInviteSignupAllowed({
        method: "GET",
        pathname: "/api/auth/sign-up/email",
      })
    ).toBe(true);
  });
});

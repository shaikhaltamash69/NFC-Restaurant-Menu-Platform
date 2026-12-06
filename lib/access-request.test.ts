import { describe, expect, it } from "vitest";
import { accessRequestSchema, normalizePhone, shouldUpdateRecentRequest } from "./access-request";

describe("access request input", () => {
  it("normalizes email, strips control characters, and normalizes phone", () => {
    const parsed = accessRequestSchema.parse({ name: "  Test\nOwner ", email: " OWNER@EXAMPLE.COM ", phone: "+91 (93721) 94085", restaurantName: " My Cafe ", city: " Pune ", message: "Hello\u0000!", website: "" });
    expect(parsed).toMatchObject({ name: "TestOwner", email: "owner@example.com", phone: "+919372194085", restaurantName: "My Cafe", city: "Pune", message: "Hello!" });
  });

  it("rejects invalid email, short identity, and oversized inputs", () => {
    expect(() => accessRequestSchema.parse({ name: "A", email: "bad", restaurantName: "X", phone: "", city: "", message: "", website: "" })).toThrow();
    expect(() => accessRequestSchema.parse({ name: "A".repeat(121), email: "a@b.com", restaurantName: "Cafe", phone: "", city: "", message: "", website: "" })).toThrow();
  });

  it("accepts a missing phone and normalizes valid phone strings", () => {
    expect(normalizePhone(" ")).toBeNull();
    expect(normalizePhone("+91-93721-94085")).toBe("+919372194085");
    expect(() => accessRequestSchema.parse({ name: "Owner", email: "a@b.com", restaurantName: "Cafe", phone: "123", city: "", message: "", website: "" })).toThrow();
  });
});

describe("access request dedupe window", () => {
  const now = Date.parse("2026-12-07T00:00:00Z");
  it("updates only a new request from the last 24 hours", () => {
    expect(shouldUpdateRecentRequest({ status: "new", createdAt: new Date(now - 23 * 60 * 60_000) }, now)).toBe(true);
    expect(shouldUpdateRecentRequest({ status: "new", createdAt: new Date(now - 25 * 60 * 60_000) }, now)).toBe(false);
    expect(shouldUpdateRecentRequest({ status: "invited", createdAt: new Date(now) }, now)).toBe(false);
    expect(shouldUpdateRecentRequest(null, now)).toBe(false);
  });
});

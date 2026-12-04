import { describe, it, expect } from "vitest";
import { z } from "zod";

// Same helper used in app/actions/admin.ts
const urlOrEmpty = z.preprocess(
  (val) => {
    if (typeof val !== "string" || val === "") return "";
    // If it looks like a URL without scheme, add https://
    if (!/^https?:\/\//i.test(val)) {
      return `https://${val}`;
    }
    return val;
  },
  z.string().url().or(z.literal("")).nullable().optional()
);

describe("URL validation for profile fields", () => {
  it("should accept empty strings", () => {
    const result = urlOrEmpty.safeParse("");
    expect(result.success).toBe(true);
    expect(result.data).toBe("");
  });

  it("should accept null", () => {
    const result = urlOrEmpty.safeParse(null);
    expect(result.success).toBe(true);
  });

  it("should accept undefined", () => {
    const result = urlOrEmpty.safeParse(undefined);
    expect(result.success).toBe(true);
  });

  it("should accept valid URL with https://", () => {
    const result = urlOrEmpty.safeParse("https://example.com");
    expect(result.success).toBe(true);
    expect(result.data).toBe("https://example.com");
  });

  it("should accept valid URL with http://", () => {
    const result = urlOrEmpty.safeParse("http://example.com");
    expect(result.success).toBe(true);
    expect(result.data).toBe("http://example.com");
  });

  it("should auto-prefix https:// to domain without scheme", () => {
    const result = urlOrEmpty.safeParse("instagram.com/xyz");
    expect(result.success).toBe(true);
    expect(result.data).toBe("https://instagram.com/xyz");
  });

  it("should auto-prefix https:// to www domain", () => {
    const result = urlOrEmpty.safeParse("www.example.com");
    expect(result.success).toBe(true);
    expect(result.data).toBe("https://www.example.com");
  });

  it("should reject garbage strings", () => {
    const result = urlOrEmpty.safeParse("not a url at all");
    expect(result.success).toBe(false);
  });

  it("should reject invalid URLs even after auto-prefix", () => {
    const result = urlOrEmpty.safeParse("not a valid domain!");
    expect(result.success).toBe(false);
  });
});

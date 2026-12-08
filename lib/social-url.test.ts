import { describe, expect, it } from "vitest";
import { isHttpUrl, normalizeSocialUrlInput, socialUrlSchema } from "./social-url";

describe("social URL input normalization", () => {
  it("trims spaces and newlines and prefixes schemeless URLs", () => {
    expect(normalizeSocialUrlInput("  https://instagram.com/x  ")).toBe("https://instagram.com/x");
    expect(normalizeSocialUrlInput("instagram.com/x\n")).toBe("https://instagram.com/x");
  });
  it("converts Instagram handles and preserves empty input", () => {
    expect(normalizeSocialUrlInput("@bawalbiryani", true)).toBe("https://instagram.com/bawalbiryani");
    expect(normalizeSocialUrlInput("bawalbiryani", true)).toBe("https://instagram.com/bawalbiryani");
    expect(normalizeSocialUrlInput("  \n ", true)).toBe("");
  });
  it("rejects non-HTTP schemes after normalization", () => {
    expect(normalizeSocialUrlInput("javascript:alert(1)")).toBe("javascript:alert(1)");
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("https://instagram.com/x")).toBe(true);
    expect(socialUrlSchema().safeParse("javascript:alert(1)").success).toBe(false);
  });
  it("validates the exact profile-form inputs", () => {
    const instagram = socialUrlSchema(true);
    expect(instagram.parse(" @name \n")).toBe("https://instagram.com/name");
    expect(instagram.parse("instagram.com/x\n")).toBe("https://instagram.com/x");
    expect(instagram.parse("")).toBe("");
  });
});

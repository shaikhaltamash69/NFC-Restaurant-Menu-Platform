import { describe, expect, it } from "vitest";
import { normalizeTel, normalizeWhatsApp, whatsappHref } from "./phone";

describe("phone normalization", () => {
  it("adds India's country code to a 10-digit number", () => {
    expect(normalizeWhatsApp("9136786098")).toBe("919136786098");
    expect(normalizeTel("9136786098")).toBe("+919136786098");
  });

  it("strips a leading trunk zero before adding the country code", () => {
    expect(normalizeWhatsApp("09136786098")).toBe("919136786098");
    expect(normalizeTel("09136786098")).toBe("+919136786098");
  });

  it("preserves an existing country code and normalizes punctuation", () => {
    expect(normalizeWhatsApp("+91 91367 86098")).toBe("919136786098");
    expect(normalizeWhatsApp("91-91367-86098")).toBe("919136786098");
    expect(whatsappHref("+91 (91367) 86098")?.startsWith("https://wa.me/919136786098")).toBe(true);
  });

  it("rejects short and empty values", () => {
    expect(normalizeWhatsApp("12345")).toBeNull();
    expect(normalizeWhatsApp("")).toBeNull();
    expect(normalizeTel("")).toBeNull();
    expect(whatsappHref(" ")).toBeNull();
  });
});

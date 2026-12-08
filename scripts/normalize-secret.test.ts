import { describe, expect, it } from "vitest";
import { normalizeSecretValue } from "./normalize-secret.mjs";

describe("GitHub secret value normalization", () => {
  it("trims newlines/whitespace and removes one matching quote pair", () => {
    expect(normalizeSecretValue(" value\n")).toBe("value");
    expect(normalizeSecretValue('  "value"  ')).toBe("value");
    expect(normalizeSecretValue("'value'\r\n")).toBe("value");
  });
  it("leaves empty and unpaired quote values otherwise unchanged", () => {
    expect(normalizeSecretValue(" \n ")).toBe("");
    expect(normalizeSecretValue('"unpaired')).toBe('"unpaired');
  });
});

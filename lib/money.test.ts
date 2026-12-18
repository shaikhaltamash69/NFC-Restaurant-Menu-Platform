import { describe, expect, it } from "vitest";
import { formatPaiseINR, fromPaise, toPaise } from "./money";

describe("paise helpers", () => {
  it.each([["0", 0], ["1", 100], ["10.5", 1050], ["10.05", 1005], ["999999.99", 99999999]])("converts %s to paise", (input, expected) => {
    expect(toPaise(input)).toBe(expected);
  });
  it("rejects unsupported precision and formats INR", () => {
    expect(() => toPaise("1.001")).toThrow();
    expect(fromPaise(1250)).toBe(12.5);
    expect(formatPaiseINR(1000)).toContain("10");
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./crypto";

const originalSecret = process.env.ORDER_KEYS_SECRET;
afterEach(() => {
  if (originalSecret === undefined) delete process.env.ORDER_KEYS_SECRET;
  else process.env.ORDER_KEYS_SECRET = originalSecret;
});

describe("encrypted provider secrets", () => {
  it("round trips and uses a fresh random IV", async () => {
    process.env.ORDER_KEYS_SECRET = btoa("01234567890123456789012345678901");
    const first = await encryptSecret("private-key");
    const second = await encryptSecret("private-key");
    expect(await decryptSecret(first)).toBe("private-key");
    expect(first).not.toBe(second);
  });
  it("fails closed without a key and rejects tampering", async () => {
    delete process.env.ORDER_KEYS_SECRET;
    await expect(encryptSecret("secret")).rejects.toThrow("ORDER_KEYS_SECRET is not configured");
    process.env.ORDER_KEYS_SECRET = btoa("01234567890123456789012345678901");
    const encrypted = await encryptSecret("secret");
    const parts = encrypted.split(".");
    parts[2] = `${parts[2].startsWith("A") ? "B" : "A"}${parts[2].slice(1)}`;
    await expect(decryptSecret(parts.join("."))).rejects.toThrow();
  });
});

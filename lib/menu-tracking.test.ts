import { describe, expect, it } from "vitest";
import { menuViewBucket, menuViewFingerprint, readSmallJsonBody, shouldIgnoreMenuView, trackPayloadSchema } from "./menu-tracking";

describe("menu view tracking helpers", () => {
  it("ignores missing, empty, and obvious automated user agents", () => {
    for (const agent of [null, "", "   ", "Googlebot", "social-preview", "HeadlessChrome", "UptimeRobot", "menu monitor"]) {
      expect(shouldIgnoreMenuView(agent)).toBe(true);
    }
    expect(shouldIgnoreMenuView("Mozilla/5.0 Chrome/140 Safari/537.36")).toBe(false);
  });

  it("validates supported sources and defaults to direct", () => {
    const restaurantId = "00000000-0000-4000-8000-000000000001";
    expect(trackPayloadSchema.parse({ restaurantId })).toEqual({ restaurantId, source: "direct" });
    expect(trackPayloadSchema.parse({ restaurantId, source: "nfc" }).source).toBe("nfc");
    expect(trackPayloadSchema.safeParse({ restaurantId, source: "other" }).success).toBe(false);
  });

  it("hashes the IP, user-agent and salt and buckets views by 30 minutes", () => {
    const first = menuViewFingerprint("192.0.2.1", "browser", "test-salt");
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(menuViewFingerprint("192.0.2.2", "browser", "test-salt")).not.toBe(first);
    expect(menuViewFingerprint("192.0.2.1", "browser", "other-salt")).not.toBe(first);
    expect(menuViewBucket(1_800_000)).toBe(1);
    expect(menuViewBucket(3_599_999)).toBe(1);
    expect(menuViewBucket(3_600_000)).toBe(2);
  });

  it("reads bounded JSON and rejects invalid or oversized bodies", async () => {
    const valid = new Request("https://example.test/api/track", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ restaurantId: "00000000-0000-4000-8000-000000000001" }),
    });
    expect(await readSmallJsonBody(valid)).toEqual({ restaurantId: "00000000-0000-4000-8000-000000000001" });

    const tooLarge = new Request("https://example.test/api/track", {
      method: "POST", body: "x".repeat(1_025),
    });
    expect(await readSmallJsonBody(tooLarge)).toBeNull();

    const invalid = new Request("https://example.test/api/track", { method: "POST", body: "{" });
    expect(await readSmallJsonBody(invalid)).toBeNull();
  });
});

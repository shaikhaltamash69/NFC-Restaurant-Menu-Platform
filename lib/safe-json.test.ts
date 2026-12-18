import { describe, expect, it } from "vitest";
import { readJsonRequestBody, readRawRequestBody } from "./safe-json";

describe("bounded request body readers", () => {
  it("parses JSON within the configured bound", async () => {
    const request = new Request("https://example.test", { method: "POST", body: JSON.stringify({ ok: true }) });
    await expect(readJsonRequestBody(request, 100)).resolves.toEqual({ ok: true });
  });

  it("rejects oversized content without returning a partial body", async () => {
    const request = new Request("https://example.test", { method: "POST", body: "123456" });
    await expect(readRawRequestBody(request, 5)).resolves.toBeNull();
  });

  it("preserves the exact raw bytes for signed webhooks", async () => {
    const raw = new Uint8Array([123, 34, 97, 34, 58, 49, 125]);
    const request = new Request("https://example.test", { method: "POST", body: raw });
    await expect(readRawRequestBody(request, 100)).resolves.toEqual(raw);
  });
});

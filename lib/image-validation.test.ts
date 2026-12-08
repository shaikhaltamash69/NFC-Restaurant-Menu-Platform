import { describe, expect, it } from "vitest";
import { imageBytesMatchMime, imageExtension } from "./image-validation";

describe("uploaded image validation", () => {
  it.each([
    ["image/jpeg", "jpg", [0xff, 0xd8, 0xff]],
    ["image/png", "png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ["image/webp", "webp", [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]],
    ["image/gif", "gif", [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]],
  ] as const)("accepts %s signatures and maps extension", (mime, ext, sig) => {
    expect(imageBytesMatchMime(new Uint8Array([...sig, 0]), mime)).toBe(true);
    expect(imageExtension(mime)).toBe(ext);
  });

  it("rejects mismatched or unsupported image contents", () => {
    expect(imageBytesMatchMime(new Uint8Array([0xff, 0xd8, 0xff]), "image/png")).toBe(false);
    expect(imageBytesMatchMime(new Uint8Array([1, 2, 3]), "image/avif")).toBe(false);
  });
});

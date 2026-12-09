import { afterEach, describe, expect, it } from "vitest";
import { resolveAssetUrl } from "./asset-url";

const previous = process.env.NEXT_PUBLIC_ASSET_BASE_URL;
afterEach(() => {
  if (previous === undefined) delete process.env.NEXT_PUBLIC_ASSET_BASE_URL;
  else process.env.NEXT_PUBLIC_ASSET_BASE_URL = previous;
});

describe("resolveAssetUrl", () => {
  it("preserves old absolute and relative URLs", () => {
    expect(resolveAssetUrl("https://storage.example/a.png")).toBe("https://storage.example/a.png");
    expect(resolveAssetUrl("/fallback.png")).toBe("/fallback.png");
  });
  it("does not return or accept blank asset URLs", () => {
    expect(resolveAssetUrl("")).toBeUndefined();
    expect(resolveAssetUrl("   ")).toBeUndefined();
  });
  it("does not resolve storage keys when the public asset endpoint is missing", () => {
    delete process.env.NEXT_PUBLIC_ASSET_BASE_URL;
    expect(resolveAssetUrl("restaurant-1/covers/cover.webp")).toBeUndefined();
  });
  it("resolves a storage key using the public asset endpoint", () => {
    process.env.NEXT_PUBLIC_ASSET_BASE_URL = "https://storage.example/";
    expect(resolveAssetUrl("abc/logos/file name.webp")).toBe("https://storage.example/restaurant-assets/abc/logos/file%20name.webp");
  });
});

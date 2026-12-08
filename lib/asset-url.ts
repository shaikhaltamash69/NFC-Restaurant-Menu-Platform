/** Resolve new storage keys while preserving legacy absolute or site-relative URLs. */
export function resolveAssetUrl(keyOrUrl: string | null | undefined): string | undefined {
  const asset = keyOrUrl?.trim();
  if (!asset) return undefined;
  if (/^(?:https?:)?\/\//i.test(asset) || asset.startsWith("/")) return asset;
  const baseValue = process.env.NEXT_PUBLIC_ASSET_BASE_URL?.trim();
  if (!baseValue) return undefined;
  const base = baseValue.replace(/\/$/, "");
  const key = asset.replace(/^restaurant-assets\//, "").trim();
  if (!key) return undefined;
  return `${base}/restaurant-assets/${key.split("/").map(encodeURIComponent).join("/")}`;
}

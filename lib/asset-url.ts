/** Resolve new storage keys while preserving legacy absolute or site-relative URLs. */
export function resolveAssetUrl(keyOrUrl: string | null | undefined): string | undefined {
  if (!keyOrUrl) return undefined;
  if (/^(?:https?:)?\/\//i.test(keyOrUrl) || keyOrUrl.startsWith("/")) return keyOrUrl;
  const base = process.env.NEXT_PUBLIC_ASSET_BASE_URL?.replace(/\/$/, "");
  if (!base) return undefined;
  const key = keyOrUrl.replace(/^restaurant-assets\//, "");
  return `${base}/restaurant-assets/${key.split("/").map(encodeURIComponent).join("/")}`;
}

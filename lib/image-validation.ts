export type SupportedImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export function imageExtension(mimeType: SupportedImageMime): string {
  return mimeType === "image/jpeg" ? "jpg"
    : mimeType === "image/png" ? "png"
    : mimeType === "image/gif" ? "gif" : "webp";
}

export function imageBytesMatchMime(bytes: Uint8Array, mimeType: string): boolean {
  const startsWith = (...signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
  if (mimeType === "image/jpeg") return startsWith(0xff, 0xd8, 0xff);
  if (mimeType === "image/png") return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (mimeType === "image/gif") {
    return startsWith(0x47, 0x49, 0x46, 0x38) &&
      (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61;
  }
  if (mimeType === "image/webp") {
    return startsWith(0x52, 0x49, 0x46, 0x46) &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  }
  return false;
}

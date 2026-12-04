"use client";

import { uploadRestaurantImageAction } from "@/app/actions/upload";
import { sanitizeFilename } from "@/lib/utils";

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export async function compressImageToWebP(
  file: File,
  maxDimension = 1200,
  quality = 0.82
): Promise<Blob> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Unsupported image format. Please use JPG, PNG, or WebP.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Image must be smaller than 4MB.");
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", quality)
  );
  return blob ?? file;
}

export async function uploadRestaurantImage(
  restaurantId: string,
  folder: "logos" | "covers" | "items" | "specials",
  file: File
): Promise<string> {
  const compressed = await compressImageToWebP(file);
  
  // Convert to base64 data URL
  const arrayBuffer = await compressed.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const base64 = btoa(String.fromCharCode(...bytes));
  const dataUrl = `data:image/webp;base64,${base64}`;

  const result = await uploadRestaurantImageAction({
    restaurantId,
    folder,
    fileData: dataUrl,
    fileName: file.name,
    mimeType: "image/webp",
  });

  if ("error" in result) {
    throw new Error(result.error);
  }

  return result.url;
}

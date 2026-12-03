"use client";

import { createClient } from "@/lib/supabase/client";
import { sanitizeFilename } from "@/lib/utils";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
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
    throw new Error("Image must be smaller than 10MB.");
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
  const supabase = createClient();
  const baseName = sanitizeFilename(file.name.replace(/\.[^.]+$/, ""));
  const path = `${restaurantId}/${folder}/${Date.now()}-${baseName}.webp`;

  const { error } = await supabase.storage
    .from("restaurant-assets")
    .upload(path, compressed, {
      contentType: "image/webp",
      upsert: false,
    });

  if (error) {
    throw new Error(error.message);
  }

  const { data } = supabase.storage.from("restaurant-assets").getPublicUrl(path);
  return data.publicUrl;
}

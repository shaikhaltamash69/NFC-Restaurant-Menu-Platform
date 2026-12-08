"use client";

import { uploadRestaurantImageAction } from "@/app/actions/upload";
import { compressImage } from "@/lib/client-image";

export class ImageUploadError extends Error {
  constructor(message: string, readonly code: string, readonly detail?: string) {
    super(message);
    this.name = "ImageUploadError";
  }
}

export async function uploadRestaurantImage(
  restaurantId: string,
  folder: "logos" | "covers" | "items" | "specials",
  file: File
): Promise<string> {
  const compressed = await compressImage(file, {
    maxSide: 1600,
    quality: 0.8,
    type: "image/webp",
  });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Could not read the compressed image."));
    reader.onerror = () => reject(new Error("Could not read the compressed image."));
    reader.readAsDataURL(compressed);
  });

  const result = await uploadRestaurantImageAction({
    restaurantId,
    folder,
    fileData: dataUrl,
    fileName: compressed.name,
    mimeType: compressed.type,
  });
  if ("error" in result) throw new ImageUploadError(result.error, result.code, result.detail);
  return result.key;
}

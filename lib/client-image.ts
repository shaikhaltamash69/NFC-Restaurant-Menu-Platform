"use client";

export type ImageCompressionOptions = {
  maxSide?: number;
  quality?: number;
  type?: "image/webp";
};

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

/** Resize and encode an image for uploads; browsers without WebP encoding use JPEG. */
export async function compressImage(
  file: File,
  { maxSide = 1600, quality = 0.8, type = "image/webp" }: ImageCompressionOptions = {}
): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare this image.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const encode = (mime: string) => new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, quality)
    );
    let blob = await encode(type);
    if (!blob || blob.type !== type) blob = await encode("image/jpeg");
    if (!blob) throw new Error("Image compression failed. Try another image.");
    const extension = blob.type === "image/webp" ? "webp" : "jpg";
    const output = new File([blob], file.name.replace(/\.[^.]+$/, `.${extension}`), {
      type: blob.type,
      lastModified: Date.now(),
    });
    if (output.size > MAX_UPLOAD_BYTES) {
      throw new Error("Image is still over 3 MB after compression. Choose a smaller image.");
    }
    return output;
  } finally {
    bitmap.close();
  }
}

import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

// Public bucket for restaurant assets (logos, item images)
export const restaurantAssets = new Files({
  adapter: neon({ bucket: "restaurant-assets" }),
});

// Private bucket for menu uploads (developer only)
export const menuUploads = new Files({
  adapter: neon({ bucket: "menu-uploads" }),
});

/**
 * Upload an image to the restaurant assets bucket
 * @param key - The object key (path) in the bucket
 * @param file - File buffer or Blob
 * @param contentType - MIME type (default: image/jpeg)
 */
export async function uploadRestaurantImage(
  key: string,
  file: Buffer | Blob,
  contentType: string = "image/jpeg"
) {
  await restaurantAssets.upload(key, file, { contentType });
  
  // Return the public URL (restaurant-assets is public_read)
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  return `${endpoint}/restaurant-assets/${key}`;
}

/**
 * Upload a menu file to the private bucket (developer only)
 */
export async function uploadMenuFile(
  key: string,
  file: Buffer | Blob,
  contentType: string
) {
  await menuUploads.upload(key, file, { contentType });
  
  // For private buckets, generate a presigned URL (expires in 1 hour)
  const url = await menuUploads.url(key, { expiresIn: 3600 });
  return url;
}

/**
 * Delete a file from restaurant assets
 */
export async function deleteRestaurantImage(key: string) {
  await restaurantAssets.delete(key);
}

/**
 * Download a menu file from the private bucket
 * @param key - The object key (path) in the bucket
 * @returns Buffer containing the file data
 */
export async function downloadMenuFile(key: string): Promise<Buffer> {
  const response = await menuUploads.download(key);
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Generate a presigned upload URL for client-side upload
 * Useful for direct browser uploads without going through the server
 */
export async function getPresignedUploadUrl(
  key: string,
  contentType: string = "image/jpeg"
) {
  return await restaurantAssets.signedUploadUrl(key, {
    expiresIn: 3600,
  });
}

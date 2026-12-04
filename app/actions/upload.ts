"use server";

import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { uploadRestaurantImage } from "@/lib/storage";
import { sanitizeFilename } from "@/lib/utils";

const MAX_FILE_BYTES = 4 * 1024 * 1024;

export async function uploadRestaurantImageAction(input: {
  restaurantId: string;
  folder: "logos" | "covers" | "items" | "specials";
  fileData: string; // base64 data URL
  fileName: string;
  mimeType: string;
}): Promise<{ url: string } | { error: string }> {
  // Check auth
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: "Unauthorized" };
  }

  // Check authorization: developer role OR restaurant member with owner/staff role
  const db = getDb();
  
  // First check if user is a developer
  const profileResult = await db.query(
    `SELECT role FROM public.profiles WHERE id = $1`,
    [session.user.id]
  );
  
  const isDeveloper = profileResult.rows.length > 0 && profileResult.rows[0].role === "developer";
  
  if (!isDeveloper) {
    // If not a developer, check restaurant membership
    const memberResult = await db.query(
      `SELECT member_role FROM public.restaurant_members 
       WHERE user_id = $1 AND restaurant_id = $2`,
      [session.user.id, input.restaurantId]
    );

    const allowedRoles = ["owner", "staff"];
    if (
      memberResult.rows.length === 0 ||
      !allowedRoles.includes(memberResult.rows[0].member_role)
    ) {
      return { error: "Only developers, owners, and staff can upload images" };
    }
  }

  try {
    // Validate MIME type
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedMimeTypes.includes(input.mimeType)) {
      return { error: "Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed." };
    }

    // Convert base64 to buffer
    const base64Data = input.fileData.split(",")[1];
    if (!base64Data) {
      return { error: "Invalid file data" };
    }
    
    const buffer = Buffer.from(base64Data, "base64");
    
    if (buffer.length > MAX_FILE_BYTES) {
      return { error: "Image exceeds 4MB limit" };
    }

    const baseName = sanitizeFilename(input.fileName.replace(/\.[^.]+$/, ""));
    const ext = input.mimeType === "image/webp" ? "webp" : "jpg";
    const path = `${input.restaurantId}/${input.folder}/${Date.now()}-${baseName}.${ext}`;

    await uploadRestaurantImage(path, buffer, input.mimeType);

    // Return the storage endpoint URL
    const url = `${process.env.AWS_ENDPOINT_URL_S3}/restaurant-assets/${path}`;
    return { url };
  } catch (error) {
    console.error("[Upload Error]", error);
    return { error: error instanceof Error ? error.message : "Upload failed" };
  }
}

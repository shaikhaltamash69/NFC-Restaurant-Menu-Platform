"use server";

import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { uploadRestaurantImage } from "@/lib/storage";
import { sanitizeFilename } from "@/lib/utils";
import { imageBytesMatchMime, imageExtension } from "@/lib/image-validation";
import { getStorageDiagnosticCode, sanitizedError, sanitizedErrorDetail } from "@/lib/safe-diagnostics";

const MAX_FILE_BYTES = 3 * 1024 * 1024;

export async function uploadRestaurantImageAction(input: {
  restaurantId: string;
  folder: "logos" | "covers" | "items" | "specials";
  fileData: string; // base64 data URL
  fileName: string;
  mimeType: string;
}): Promise<{ key: string } | { error: string; code: string; detail?: string }> {
  // Check auth
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { error: "Unauthorized", code: "UNAUTHORIZED" };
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
      return { error: "Only developers, owners, and staff can upload images", code: "FORBIDDEN" };
    }
  }

  try {
    // Validate MIME type
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedMimeTypes.includes(input.mimeType)) {
      return { error: "Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed.", code: "UNSUPPORTED_FILE_TYPE" };
    }

    // Convert base64 to buffer
    const [header, base64Data] = input.fileData.split(",", 2);
    if (!base64Data) {
      return { error: "Invalid file data", code: "INVALID_FILE_DATA" };
    }

    const declaredMimeType = /^data:(image\/(?:jpeg|png|webp|gif));base64$/i.exec(header ?? "")?.[1];
    if (declaredMimeType !== input.mimeType) return { error: "Invalid image data.", code: "INVALID_FILE_DATA" };
    
    const buffer = Buffer.from(base64Data, "base64");
    
    if (buffer.length > MAX_FILE_BYTES) {
      return { error: "Image exceeds the 3 MB upload limit.", code: "BODY_TOO_LARGE" };
    }

    if (!imageBytesMatchMime(new Uint8Array(buffer), input.mimeType)) {
      return { error: "The image contents do not match the selected file type.", code: "INVALID_FILE_DATA" };
    }

    const baseName = sanitizeFilename(input.fileName.replace(/\.[^.]+$/, ""));
    const ext = imageExtension(input.mimeType as "image/jpeg" | "image/png" | "image/webp" | "image/gif");
    const path = `${input.restaurantId}/${input.folder}/${crypto.randomUUID()}-${baseName}.${ext}`;

    await uploadRestaurantImage(path, buffer, input.mimeType);

    return { key: path };
  } catch (error) {
    const code = getStorageDiagnosticCode(error, "PUT");
    console.error("[Upload Error]", { code, error: sanitizedError(error) });
    return { error: "Image upload failed. Please try again.", code, detail: sanitizedErrorDetail(error) };
  }
}

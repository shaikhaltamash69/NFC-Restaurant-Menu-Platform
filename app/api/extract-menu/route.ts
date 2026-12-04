import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { extractMenuFromImage, computeFileHash } from "@/lib/menu-extraction";
import { checkRateLimit } from "@/lib/rate-limit";
import { uploadMenuFile } from "@/lib/storage";
import { sanitizeFilename } from "@/lib/utils";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // 4MB (Vercel serverless limit ~4.5MB)
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export async function POST(request: NextRequest) {
  // Check auth
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check developer role
  const db = getDb();
  const profileResult = await db.query(
    `SELECT role FROM public.profiles WHERE id = $1`,
    [session.user.id]
  );
  
  if (profileResult.rows.length === 0 || profileResult.rows[0].role !== "developer") {
    return NextResponse.json({ error: "Developer access required" }, { status: 403 });
  }

  // Rate limiting
  const rl = checkRateLimit(`extract:${session.user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many extraction requests. Please wait a minute." },
      { status: 429 }
    );
  }

  // Check if this is a retry request (JSON body)
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON" },
        { status: 400 }
      );
    }

    const { uploadId } = body;

    if (!uploadId || typeof uploadId !== "string") {
      return NextResponse.json(
        { error: "uploadId is required for retry" },
        { status: 400 }
      );
    }

    try {
      // Load upload record
      const uploadResult = await db.query(
        `SELECT id, restaurant_id, file_url, file_type, status 
         FROM public.menu_uploads 
         WHERE id = $1`,
        [uploadId]
      );

      if (uploadResult.rows.length === 0) {
        return NextResponse.json(
          { error: "Upload not found" },
          { status: 404 }
        );
      }

      const upload = uploadResult.rows[0];

      if (upload.status !== "failed") {
        return NextResponse.json(
          { error: "Only failed uploads can be retried" },
          { status: 409 }
        );
      }

      // Update status to processing
      await db.query(
        `UPDATE public.menu_uploads SET status = $1, error = NULL WHERE id = $2`,
        ["processing", uploadId]
      );

      // Download the stored file from Neon Object Storage
      const { downloadMenuFile } = await import("@/lib/storage");
      const bytes = await downloadMenuFile(upload.file_url);

      // Re-extract
      const extracted = await extractMenuFromImage({
        bytes: new Uint8Array(bytes),
        mimeType: upload.file_type,
        filename: upload.file_url.split("/").pop() || "retry.jpg",
        restaurantId: upload.restaurant_id,
      });

      // Update with new extraction
      await db.query(
        `UPDATE public.menu_uploads 
         SET status = $1, extracted_json = $2
         WHERE id = $3`,
        ["extracted", JSON.stringify(extracted), uploadId]
      );

      // Generate presigned URL for preview
      const { menuUploads } = await import("@/lib/storage");
      const signedUrl = await menuUploads.url(upload.file_url, { expiresIn: 3600 });

      return NextResponse.json({
        uploadId,
        extracted,
        signedUrl,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Re-extraction failed";
      
      console.error("[Menu Re-Extraction Error]", {
        uploadId,
        error: err,
      });
      
      await db.query(
        `UPDATE public.menu_uploads 
         SET status = $1, error = $2
         WHERE id = $3`,
        ["failed", message, uploadId]
      );
      
      // Return user-friendly error (503) if all providers failed
      if (message.includes("All AI providers failed") || 
          message.includes("unavailable") ||
          message.includes("busy")) {
        return NextResponse.json(
          { error: "AI service is busy. Please retry in a minute." },
          { status: 503 }
        );
      }
      
      // Other errors
      return NextResponse.json(
        { error: "Extraction failed. Please try again." },
        { status: 500 }
      );
    }
  }

  // Original file upload flow
  const formData = await request.formData();
  const restaurantId = String(formData.get("restaurantId") ?? "");
  const file = formData.get("file");

  if (!restaurantId || !(file instanceof File)) {
    return NextResponse.json(
      { error: "restaurantId and file are required" },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: "Unsupported file type. Upload JPG, PNG, WebP, or PDF." },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: file.type === "application/pdf" 
        ? "PDF exceeds 4MB limit. Try compressing it or extracting pages."
        : "Image exceeds 4MB limit." 
      },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const fileHash = computeFileHash(bytes);
  const safeName = sanitizeFilename(file.name);
  const storagePath = `${restaurantId}/${Date.now()}-${safeName}`;

  let uploadId: string | null = null;

  try {
    // Upload to Neon Object Storage
    await uploadMenuFile(storagePath, Buffer.from(bytes), file.type);

    // Insert upload record with hash
    const uploadResult = await db.query(
      `INSERT INTO public.menu_uploads 
        (restaurant_id, file_url, file_type, file_hash, status, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [restaurantId, storagePath, file.type, fileHash, "processing", session.user.id]
    );
    uploadId = uploadResult.rows[0].id;

    // Extract menu (with caching by hash)
    const extracted = await extractMenuFromImage({
      bytes,
      mimeType: file.type,
      filename: safeName,
      restaurantId,
    });

    // Update upload status
    await db.query(
      `UPDATE public.menu_uploads 
       SET status = $1, extracted_json = $2
       WHERE id = $3`,
      ["extracted", JSON.stringify(extracted), uploadId]
    );

    return NextResponse.json({
      uploadId,
      extracted,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Menu extraction failed";
    
    // Log full error server-side for debugging
    console.error("[Menu Extraction Error]", {
      uploadId,
      restaurantId,
      filename: safeName,
      error: err,
    });
    
    if (uploadId) {
      await db.query(
        `UPDATE public.menu_uploads 
         SET status = $1, error = $2
         WHERE id = $3`,
        ["failed", message, uploadId]
      );
    }
    
    // Return user-friendly error (503) if all providers failed
    if (message.includes("All AI providers failed") || 
        message.includes("unavailable") ||
        message.includes("busy")) {
      return NextResponse.json(
        { error: "AI service is busy. Please retry in a minute." },
        { status: 503 }
      );
    }
    
    // Other errors
    return NextResponse.json(
      { error: "Extraction failed. Please try again." },
      { status: 500 }
    );
  }
}

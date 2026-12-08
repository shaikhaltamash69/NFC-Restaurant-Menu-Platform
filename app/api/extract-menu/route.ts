import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { extractMenuFromImage, computeFileHash, MenuExtractionFailedError, type ProviderAttempt } from "@/lib/menu-extraction";
import { checkRateLimit } from "@/lib/rate-limit";
import { uploadMenuFile } from "@/lib/storage";
import { sanitizeFilename } from "@/lib/utils";
import { getStorageDiagnosticCode, sanitizedError, sanitizedErrorDetail, StorageRequestError } from "@/lib/safe-diagnostics";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // 4MB (Vercel serverless limit ~4.5MB)
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function extractionErrorCode(error: unknown, stage: "storage" | "ai") {
  if (error instanceof StorageRequestError) return getStorageDiagnosticCode(error, stage === "storage" ? "GET" : "PUT");
  if (stage === "storage" && error instanceof Error && /fetch failed|socket|network/i.test(error.message)) return "STORAGE_NETWORK";
  if (stage === "storage") return getStorageDiagnosticCode(error, "GET");
  const message = error instanceof Error ? error.message : "";
  return /all (?:ai )?providers failed/i.test(message) ? "AI_ALL_PROVIDERS_FAILED" : "EXTRACTION_FAILED";
}

function formatProviderAttempts(attempts: ProviderAttempt[]) {
  return attempts
    .map(({ provider, attempt, outcome, latencyMs }) => `${provider}#${attempt}:${outcome}:${latencyMs}ms`)
    .join(", ")
    .slice(0, 500);
}

async function saveExtractedUpload(
  db: ReturnType<typeof getDb>,
  uploadId: string,
  menu: unknown,
  provider: string
) {
  try {
    await db.query(
      `UPDATE public.menu_uploads SET status = $1, extracted_json = $2, provider = $3 WHERE id = $4`,
      ["extracted", JSON.stringify(menu), provider, uploadId]
    );
  } catch (error) {
    // Migration 008 is optional until the operator applies it.
    if (!(error && typeof error === "object" && "code" in error && error.code === "42703")) throw error;
    await db.query(
      `UPDATE public.menu_uploads SET status = $1, extracted_json = $2 WHERE id = $3`,
      ["extracted", JSON.stringify(menu), uploadId]
    );
  }
}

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
    let retryStage: "storage" | "ai" = "storage";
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
      retryStage = "ai";
    const extraction = await extractMenuFromImage({
        bytes: new Uint8Array(bytes),
        mimeType: upload.file_type,
        filename: upload.file_url.split("/").pop() || "retry.jpg",
        restaurantId: upload.restaurant_id,
        signal: request.signal,
      });

      // Update with new extraction
      await saveExtractedUpload(db, uploadId, extraction.menu, extraction.provider);

      // Generate presigned URL for preview
      const { getMenuFileUrl } = await import("@/lib/storage");
      retryStage = "storage";
      const signedUrl = await getMenuFileUrl(upload.file_url, 3600);

      return NextResponse.json({
        uploadId,
        extracted: extraction.menu,
        provider: extraction.provider,
        attempt: extraction.attempt,
        attempts: extraction.attempts,
        signedUrl,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Re-extraction failed";
      const code = extractionErrorCode(err, retryStage);
      const safeError = sanitizedError(err);
      const detail = sanitizedErrorDetail(err);
      const attempts = err instanceof MenuExtractionFailedError ? err.attempts : [];
      const attemptSummary = formatProviderAttempts(attempts);
      console.error("[Menu Re-Extraction Error]", { uploadId, code, attempts, error: safeError });
      
      await db.query(
        `UPDATE public.menu_uploads 
         SET status = $1, error = $2
         WHERE id = $3`,
        ["failed", attemptSummary || safeError.message, uploadId]
      );
      
      // Return user-friendly error (503) if all providers failed
      if (message.includes("All AI providers failed") || 
          message.includes("unavailable") ||
          message.includes("busy")) {
        return NextResponse.json(
          { error: "AI service is busy. Please retry in a minute.", code, detail, attempts },
          { status: 503 }
        );
      }
      
      // Other errors
      return NextResponse.json(
        { error: "Extraction failed. Please try again.", code, detail },
        { status: 500 }
      );
    }
  }

  // Original file upload flow
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (error) {
    const code = "BODY_TOO_LARGE";
    console.error("[Menu Extraction Error]", { code, error: sanitizedError(error) });
    return NextResponse.json({ error: "Upload request could not be read. Try an image under 4 MB.", code, detail: sanitizedErrorDetail(error) }, { status: 413 });
  }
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
        : "Image exceeds 4MB limit.",
        code: "BODY_TOO_LARGE",
        detail: file.type === "application/pdf" ? "Maximum PDF size is 4 MB." : "Maximum image size is 4 MB.",
      },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const fileHash = computeFileHash(bytes);
  const safeName = sanitizeFilename(file.name);
  const storagePath = `${restaurantId}/${Date.now()}-${safeName}`;

  let uploadId: string | null = null;

  let stage: "storage" | "ai" = "storage";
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
    stage = "ai";
      const extraction = await extractMenuFromImage({
      bytes,
      mimeType: file.type,
      filename: safeName,
      restaurantId,
      signal: request.signal,
    });

    // Update upload status
    await saveExtractedUpload(db, uploadId!, extraction.menu, extraction.provider);

    return NextResponse.json({
      uploadId,
      extracted: extraction.menu,
      provider: extraction.provider,
      attempt: extraction.attempt,
      attempts: extraction.attempts,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Menu extraction failed";
    const code = extractionErrorCode(err, stage);
    const safeError = sanitizedError(err);
    const detail = sanitizedErrorDetail(err);
    const attempts = err instanceof MenuExtractionFailedError ? err.attempts : [];
    const attemptSummary = formatProviderAttempts(attempts);
    console.error("[Menu Extraction Error]", {
      uploadId,
      code,
      attempts,
      error: safeError,
    });
    
    if (uploadId) {
      await db.query(
        `UPDATE public.menu_uploads 
         SET status = $1, error = $2
         WHERE id = $3`,
        ["failed", attemptSummary || safeError.message, uploadId]
      );
    }
    
    // Return user-friendly error (503) if all providers failed
    if (message.includes("All AI providers failed") || 
        message.includes("unavailable") ||
        message.includes("busy")) {
      return NextResponse.json(
        { error: "AI service is busy. Please retry in a minute.", code, detail, attempts },
        { status: 503 }
      );
    }
    
    // Other errors
    return NextResponse.json(
      { error: "Extraction failed. Please try again.", code, detail },
      { status: 500 }
    );
  }
}

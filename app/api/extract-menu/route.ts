import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { extractMenuFromImage } from "@/lib/menu-extraction";
import { checkRateLimit } from "@/lib/rate-limit";
import { uploadMenuFile } from "@/lib/storage";
import { sanitizeFilename } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024;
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
      { error: "File exceeds 10MB limit." },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const safeName = sanitizeFilename(file.name);
  const storagePath = `${restaurantId}/${Date.now()}-${safeName}`;

  let uploadId: string | null = null;

  try {
    // Upload to Neon Object Storage
    await uploadMenuFile(storagePath, Buffer.from(bytes), file.type);

    // Insert upload record
    const uploadResult = await db.query(
      `INSERT INTO public.menu_uploads 
        (restaurant_id, file_url, file_type, status, uploaded_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [restaurantId, storagePath, file.type, "processing", session.user.id]
    );
    uploadId = uploadResult.rows[0].id;

    // Extract menu
    const extracted = await extractMenuFromImage({
      bytes,
      mimeType: file.type,
      filename: safeName,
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
    
    // Log full error for debugging
    console.error("[Menu Extraction Error]", err);
    
    if (uploadId) {
      await db.query(
        `UPDATE public.menu_uploads 
         SET status = $1, error = $2
         WHERE id = $3`,
        ["failed", message, uploadId]
      );
    }
    
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import "server-only";
import { createHash } from "crypto";
import { getDb } from "./db";
import {
  extractedMenuSchema,
  annotateConfidenceFlags,
  type ExtractedMenu,
} from "./menu-schema";

const EXTRACTION_PROMPT = `You are an expert restaurant menu digitization AI specializing in Indian restaurants (all prices in INR ₹).

TASK: Extract ALL categories, dishes, descriptions, prices, and variants from this menu image with MAXIMUM ACCURACY.

OUTPUT FORMAT (strict JSON only, no markdown, no code fences):
{
  "categories": [
    {
      "name": "Category Name",
      "items": [
        {
          "name": "Dish Name",
          "description": "Full description if visible, otherwise empty string",
          "price": 250,
          "diet": "veg" | "non_veg" | "egg" | "vegan",
          "variants": [
            { "label": "Half", "price": 160 },
            { "label": "Full", "price": 280 }
          ],
          "confidence_notes": []
        }
      ]
    }
  ]
}

CRITICAL RULES:
1. OCR ACCURACY: Read text VERY carefully. Don't hallucinate dish names or prices.
2. PRICES: Extract exact prices. If a price is illegible/missing, set to 0 and add "Missing price - needs manual review" to confidence_notes.
3. VARIANTS: If multiple sizes exist (Half/Full, Small/Medium/Large, Regular/Family Pack), create variant objects with their prices.
4. DIET TYPE: Determine from dish name, icons (🟢=veg, 🔴=non-veg, 🟡=egg), or ingredients:
   - "veg": paneer, vegetables, dal, aloo, gobi, mushroom
   - "non_veg": chicken, mutton, lamb, fish, prawn, seafood, keema
   - "egg": egg-based dishes
   - "vegan": explicitly vegan or plant-based
5. DESCRIPTIONS: Extract ingredient lists, cooking methods, or any descriptive text under dish names.
6. CATEGORIES: Group dishes under correct section headers (Starters, Mains, Breads, Rice, Desserts, Beverages, etc.)
7. CONFIDENCE NOTES: Flag issues.

SCAN THE ENTIRE IMAGE. Return ONLY the JSON object. No explanations, no markdown.`;

const TEXT_EXTRACTION_PROMPT = `You are an expert restaurant menu digitization AI specializing in Indian restaurants (all prices in INR ₹).

TASK: Extract ALL categories, dishes, descriptions, prices, and variants from this menu TEXT with MAXIMUM ACCURACY.

The text below was extracted from a PDF menu. Parse it and structure it into the JSON format.

OUTPUT FORMAT (strict JSON only, no markdown, no code fences):
{
  "categories": [
    {
      "name": "Category Name",
      "items": [
        {
          "name": "Dish Name",
          "description": "Full description if visible, otherwise empty string",
          "price": 250,
          "diet": "veg" | "non_veg" | "egg" | "vegan",
          "variants": [
            { "label": "Half", "price": 160 },
            { "label": "Full", "price": 280 }
          ],
          "confidence_notes": []
        }
      ]
    }
  ]
}

CRITICAL RULES:
1. ACCURACY: Extract exact text. Don't hallucinate dish names or prices.
2. PRICES: Extract exact prices. If a price is illegible/missing, set to 0 and add "Missing price - needs manual review" to confidence_notes.
3. VARIANTS: If multiple sizes exist, create variant objects with their prices.
4. DIET TYPE: Determine from dish name, keywords, or ingredients.
5. DESCRIPTIONS: Extract ingredient lists, cooking methods, or any descriptive text under dish names.
6. CATEGORIES: Group dishes under correct section headers.

Return ONLY the JSON object. No explanations, no markdown.

MENU TEXT:
---
{{MENU_TEXT}}
---`;

/**
 * Extract text from PDF buffer using pdf-parse v2 API
 */
async function extractTextFromPdf(bytes: Uint8Array): Promise<string> {
  try {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: Buffer.from(bytes) });
    const result = await parser.getText();
    await parser.destroy();
    return result.text.trim();
  } catch (error) {
    throw new Error(`PDF text extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Compute SHA-256 hash of file bytes for caching
 */
export function computeFileHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Check cache for existing extraction by file hash and restaurant
 */
async function checkExtractionCache(
  fileHash: string,
  restaurantId: string
): Promise<ExtractedMenu | null> {
  try {
    const db = getDb();
    const result = await db.query(
      `SELECT extracted_json FROM public.menu_uploads
       WHERE file_hash = $1 AND restaurant_id = $2 AND extracted_json IS NOT NULL
       LIMIT 1`,
      [fileHash, restaurantId]
    );
    
    if (result.rows.length > 0) {
      console.log(`[Menu Extraction] Cache HIT for hash ${fileHash.slice(0, 12)}...`);
      return result.rows[0].extracted_json as ExtractedMenu;
    }
    
    return null;
  } catch (error) {
    console.error("[Menu Extraction] Cache check failed:", error);
    return null;
  }
}

/**
 * Attempt extraction with retry logic and timeout
 */
async function attemptExtraction(
  providerName: string,
  extractFn: () => Promise<unknown>,
  maxAttempts: number = 2
): Promise<{ success: true; data: unknown } | { success: false; error: string }> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);
      
      const data = await Promise.race([
        extractFn(),
        new Promise((_, reject) => {
          controller.signal.addEventListener("abort", () =>
            reject(new Error("Request timeout after 25s"))
          );
        }),
      ]);
      
      clearTimeout(timeoutId);
      
      // Strip ```json fences if present
      let cleaned = typeof data === "string" ? data : JSON.stringify(data);
      cleaned = cleaned.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      
      // Parse and validate
      const parsed = JSON.parse(cleaned);
      const validated = extractedMenuSchema.parse(parsed);
      
      console.log(`[Menu Extraction] ✓ ${providerName} succeeded (attempt ${attempt}/${maxAttempts})`);
      return { success: true, data: validated };
      
    } catch (error: any) {
      const statusMatch = error.message?.match(/\((\d{3})\)/);
      const status = statusMatch ? parseInt(statusMatch[1]) : 0;
      
      // Retry on 429, 500, 503, or timeout
      const shouldRetry = [429, 500, 503].includes(status) || 
                         error.message?.includes("timeout");
      
      if (shouldRetry && attempt < maxAttempts) {
        const backoff = attempt === 1 ? 800 : 1600;
        console.log(`[Menu Extraction] ${providerName} error (${error.message?.slice(0, 100)}), retrying in ${backoff}ms...`);
        await new Promise(resolve => setTimeout(resolve, backoff));
        continue;
      }
      
      // Don't retry on other 4xx errors - skip to next provider
      return { success: false, error: error.message || String(error) };
    }
  }
  
  return { success: false, error: "Max attempts exceeded" };
}

/**
 * Extract using Gemini with header auth
 */
async function extractWithGemini(
  base64Data: string,
  mimeType: string,
  model: string
): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: EXTRACTION_PROMPT },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
        topP: 0.95,
        topK: 40,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text) throw new Error("Gemini returned empty response");
  
  return JSON.parse(text);
}

/**
 * Extract using Gemini text-only mode
 */
async function extractWithGeminiText(
  menuText: string,
  model: string
): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const prompt = TEXT_EXTRACTION_PROMPT.replace('{{MENU_TEXT}}', menuText);
  
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
        topP: 0.95,
        topK: 40,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini text error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text) throw new Error("Gemini returned empty response");
  
  return JSON.parse(text);
}

/**
 * Extract using Groq (qwen/qwen3.8-27b vision model)
 */
async function extractWithGroq(
  base64Data: string,
  mimeType: string
): Promise<unknown> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY not configured");

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "qwen/qwen3.8-27b",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACTION_PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64Data}` },
            },
          ],
        },
      ],
      temperature: 0.1,
      max_completion_tokens: 16384,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  
  const text = json.choices?.[0]?.message?.content ?? "";
  if (!text) throw new Error("Groq returned empty response");
  
  return JSON.parse(text);
}

/**
 * Mock extraction for development
 */
function getMockExtractedMenu(filename: string): ExtractedMenu {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Mock extraction not allowed in production. Configure GEMINI_API_KEY or GROQ_API_KEY.");
  }
  
  if (process.env.AI_PROVIDER !== "mock") {
    throw new Error("No AI provider configured. Set AI_PROVIDER=mock in development or add API keys.");
  }
  
  return {
    categories: [
      {
        name: "Mock Starters",
        items: [
          {
            name: "Crispy Corn Pepper Salt",
            description: "Mock extracted data - configure AI provider for real extraction",
            price: 220,
            diet: "veg",
            variants: [],
            confidence_notes: ["Mock data - not real extraction"],
          },
        ],
      },
    ],
  };
}

/**
 * Main extraction entrypoint with fallback chain:
 * 1. Gemini primary model
 * 2. Gemini fallback model
 * 3. Groq qwen/qwen3.8-27b
 * 
 * With hash-based caching to avoid redundant API calls.
 */
export async function extractMenuFromImage(input: {
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
  restaurantId?: string;
}): Promise<ExtractedMenu> {
  // Check cache first if restaurant ID provided
  if (input.restaurantId) {
    const fileHash = computeFileHash(input.bytes);
    const cached = await checkExtractionCache(fileHash, input.restaurantId);
    if (cached) {
      return cached;
    }
  }
  
  // Handle PDFs: extract text first, then use text-only models if sufficient
  if (input.mimeType === "application/pdf") {
    console.log("[Menu Extraction] PDF detected, extracting text...");
    const menuText = await extractTextFromPdf(input.bytes);
    
    // If text is sufficient (>50 chars), use text-only extraction
    if (menuText && menuText.length >= 50) {
      console.log(`[Menu Extraction] Extracted ${menuText.length} characters from PDF`);
      
      const geminiPrimary = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const geminiFallback = process.env.GEMINI_FALLBACK_MODEL || "gemini-2.5-flash-lite";
      
      // Try Gemini primary (text)
      if (process.env.GEMINI_API_KEY) {
        const result = await attemptExtraction(
          `Gemini ${geminiPrimary} (text)`,
          () => extractWithGeminiText(menuText, geminiPrimary)
        );
        if (result.success) {
          return annotateConfidenceFlags(result.data as ExtractedMenu);
        }
      }
      
      // Try Gemini fallback (text)
      if (process.env.GEMINI_API_KEY && geminiFallback !== geminiPrimary) {
        const result = await attemptExtraction(
          `Gemini ${geminiFallback} (text)`,
          () => extractWithGeminiText(menuText, geminiFallback)
        );
        if (result.success) {
          return annotateConfidenceFlags(result.data as ExtractedMenu);
        }
      }
    } else {
      // PDF has insufficient text - treat as image-based PDF
      console.log("[Menu Extraction] PDF text insufficient (<50 chars), treating as image PDF");
      const base64Data = Buffer.from(input.bytes).toString("base64");
      
      const geminiPrimary = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const geminiFallback = process.env.GEMINI_FALLBACK_MODEL || "gemini-2.5-flash-lite";
      
      // Try Gemini primary (vision with PDF)
      if (process.env.GEMINI_API_KEY) {
        const result = await attemptExtraction(
          `Gemini ${geminiPrimary} (PDF vision)`,
          () => extractWithGemini(base64Data, "application/pdf", geminiPrimary)
        );
        if (result.success) {
          return annotateConfidenceFlags(result.data as ExtractedMenu);
        }
      }
      
      // Try Gemini fallback (vision with PDF)
      if (process.env.GEMINI_API_KEY && geminiFallback !== geminiPrimary) {
        const result = await attemptExtraction(
          `Gemini ${geminiFallback} (PDF vision)`,
          () => extractWithGemini(base64Data, "application/pdf", geminiFallback)
        );
        if (result.success) {
          return annotateConfidenceFlags(result.data as ExtractedMenu);
        }
      }
      
      // Try Groq (vision)
      if (process.env.GROQ_API_KEY) {
        const result = await attemptExtraction(
          "Groq qwen/qwen3.8-27b",
          () => extractWithGroq(base64Data, input.mimeType)
        );
        if (result.success) {
          return annotateConfidenceFlags(result.data as ExtractedMenu);
        }
      }
      
      // All providers failed
      throw new Error("All AI providers failed or are unavailable");
    }
  }
  
  // Handle images: vision models only
  const base64Data = Buffer.from(input.bytes).toString("base64");
  const geminiPrimary = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const geminiFallback = process.env.GEMINI_FALLBACK_MODEL || "gemini-2.5-flash-lite";
  
  // Try Gemini primary (vision)
  if (process.env.GEMINI_API_KEY) {
    const result = await attemptExtraction(
      `Gemini ${geminiPrimary}`,
      () => extractWithGemini(base64Data, input.mimeType, geminiPrimary)
    );
    if (result.success) {
      return annotateConfidenceFlags(result.data as ExtractedMenu);
    }
  }
  
  // Try Gemini fallback (vision)
  if (process.env.GEMINI_API_KEY && geminiFallback !== geminiPrimary) {
    const result = await attemptExtraction(
      `Gemini ${geminiFallback}`,
      () => extractWithGemini(base64Data, input.mimeType, geminiFallback)
    );
    if (result.success) {
      return annotateConfidenceFlags(result.data as ExtractedMenu);
    }
  }
  
  // Try Groq (vision)
  if (process.env.GROQ_API_KEY) {
    const result = await attemptExtraction(
      "Groq qwen/qwen3.8-27b",
      () => extractWithGroq(base64Data, input.mimeType)
    );
    if (result.success) {
      return annotateConfidenceFlags(result.data as ExtractedMenu);
    }
  }
  
  // All providers failed - check if mock is allowed
  if (process.env.AI_PROVIDER === "mock" && process.env.NODE_ENV !== "production") {
    console.log("[Menu Extraction] All providers failed, using mock data");
    return getMockExtractedMenu(input.filename);
  }
  
  // No providers available or all failed
  throw new Error("All AI providers failed or are unavailable");
}

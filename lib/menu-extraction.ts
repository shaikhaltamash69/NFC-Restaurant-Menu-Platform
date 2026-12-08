import "server-only";
import { createHash } from "crypto";
import { getDb } from "./db";
import {
  mapExtractedJsonToReviewMenu,
  annotateConfidenceFlags,
  type ExtractedMenu,
} from "./menu-schema";

export interface ProviderAttempt {
  provider: string;
  attempt: number;
  outcome: string;
  latencyMs: number;
}

export interface MenuExtractionResult {
  menu: ExtractedMenu;
  provider: string;
  attempt: number;
  attempts: ProviderAttempt[];
}

export class MenuExtractionFailedError extends Error {
  constructor(readonly attempts: ProviderAttempt[]) {
    super("All AI providers failed or are unavailable");
    this.name = "MenuExtractionFailedError";
  }
}

const unavailableGeminiUntil = new Map<string, number>();
const unavailableGeminiReason = new Map<string, "http_404" | "http_5xx_timeout">();
const GEMINI_NOT_FOUND_COOLDOWN_MS = 10 * 60 * 1000;
const consecutiveTransientFailures = new Map<string, number>();
const GEMINI_TRANSIENT_COOLDOWN_MS = 3 * 60 * 1000;

class ProviderHttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
    this.name = "ProviderHttpError";
  }
}

class ProviderResponse {
  constructor(readonly status: number, readonly data: unknown) {}
}

class ProviderResponseError extends Error {
  constructor(readonly status: number, readonly outcome: string) {
    super(outcome);
    this.name = "ProviderResponseError";
  }
}

function providerOutcome(error: unknown, responseStatus: number | null): string {
  if (error instanceof ProviderHttpError) return `http_${error.status}`;
  if (error instanceof ProviderResponseError) return `http_${error.status}_${error.outcome}`;
  const statusPrefix = responseStatus === null ? "no_http_status" : `http_${responseStatus}`;
  if (error instanceof Error && /timeout|abort/i.test(error.message)) return `${statusPrefix}_timeout`;
  if (error instanceof SyntaxError) return `${statusPrefix}_invalid_json`;
  if (error instanceof Error && "issues" in error) return `${statusPrefix}_schema_invalid`;
  if (error instanceof TypeError) return `${statusPrefix}_network_error`;
  return `${statusPrefix}_provider_error`;
}

export const MENU_EXTRACTION_PROMPT = `You are an expert restaurant menu digitization AI specializing in Indian restaurants (all prices in INR ₹).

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

export function getGeminiGenerationConfig(model: string) {
  return {
    responseMimeType: "application/json",
    // Gemini 3.5 deprecates sampling controls; omitting them avoids 400s and
    // follows Google's current model-specific generateContent guidance.
    ...( /^gemini-3\.(?:8|7)-/i.test(model)
      ? { thinkingConfig: { thinkingLevel: "LOW" } }
      : /^gemini-3\./i.test(model)
        ? { thinkingConfig: { thinkingLevel: "MINIMAL" } }
        : {}),
  };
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
  extractFn: (signal: AbortSignal) => Promise<unknown>,
  options: { maxAttempts?: number; timeoutMs: number; deadline: number; signal?: AbortSignal }
): Promise<
  | { success: true; data: ExtractedMenu; provider: string; attempt: number; attempts: ProviderAttempt[] }
  | { success: false; attempts: ProviderAttempt[] }
> {
  const attempts: ProviderAttempt[] = [];
  const maxAttempts = options.maxAttempts ?? 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let responseStatus: number | null = null;
    const started = Date.now();
    try {
      if (options.signal?.aborted) throw new Error("Request aborted");
      const remaining = options.deadline - Date.now();
      if (remaining <= 0) throw new Error("Overall extraction timeout");
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), Math.min(options.timeoutMs, remaining));
      const forwardAbort = () => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let response: unknown;
      try {
        response = await extractFn(controller.signal);
      } finally {
        clearTimeout(timeoutId);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
      const data = response instanceof ProviderResponse ? response.data : response;
      responseStatus = response instanceof ProviderResponse ? response.status : null;
      
      // Strip ```json fences if present
      let cleaned = typeof data === "string" ? data : JSON.stringify(data);
      cleaned = cleaned.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      
      // Parse and validate
      const parsed = JSON.parse(cleaned);
      const validated = mapExtractedJsonToReviewMenu(parsed);
      
      attempts.push({ provider: providerName, attempt, outcome: responseStatus === null ? "no_http_status_success" : `http_${responseStatus}_success`, latencyMs: Date.now() - started });
      console.info("[Menu Extraction] provider attempt", attempts.at(-1));
      return { success: true, data: validated, provider: providerName, attempt, attempts };
      
    } catch (error: any) {
      const status = error instanceof ProviderHttpError ? error.status : 0;
      const outcome = providerOutcome(error, responseStatus);
      attempts.push({ provider: providerName, attempt, outcome, latencyMs: Date.now() - started });
      
      // Only retry transient provider throttling and overload responses.
      const shouldRetry = [429, 503].includes(status);
      if (options.signal?.aborted) throw error;
      
      if (shouldRetry && attempt < maxAttempts) {
        const backoff = 700;
        console.info("[Menu Extraction] provider retry", { provider: providerName, attempt, outcome, backoffMs: backoff });
        await new Promise<void>((resolve, reject) => {
          let timer: ReturnType<typeof setTimeout> | undefined;
          const cleanup = () => options.signal?.removeEventListener("abort", onAbort);
          const onAbort = () => { if (timer) clearTimeout(timer); cleanup(); reject(new Error("Request aborted")); };
          if (options.signal?.aborted) return onAbort();
          options.signal?.addEventListener("abort", onAbort, { once: true });
          timer = setTimeout(() => { cleanup(); resolve(); }, backoff);
        });
        continue;
      }
      
      // Don't retry on other 4xx errors - skip to next provider
      return { success: false, attempts };
    }
  }

  return { success: false, attempts };
}

/**
 * Extract using Gemini with header auth
 */
async function extractWithGemini(
  base64Data: string,
  mimeType: string,
  model: string,
  signal: AbortSignal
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
    signal,
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: MENU_EXTRACTION_PROMPT },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: getGeminiGenerationConfig(model),
    }),
  });

  if (!res.ok) {
    throw new ProviderHttpError(res.status);
  }

  let json: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  try {
    json = await res.json() as typeof json;
  } catch {
    throw new ProviderResponseError(res.status, "invalid_json");
  }
  
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text) throw new ProviderResponseError(res.status, "empty_response");
  
  return new ProviderResponse(res.status, text);
}

/**
 * Extract using Groq (qwen/qwen3.8-27b vision model)
 */
async function extractWithGroq(
  base64Data: string,
  mimeType: string,
  signal: AbortSignal
): Promise<unknown> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY not configured");

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal,
    body: JSON.stringify({
      model: "qwen/qwen3.8-27b",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: MENU_EXTRACTION_PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64Data}` },
            },
          ],
        },
      ],
      temperature: 0.1,
      max_completion_tokens: 16384,
      reasoning_effort: "none",
    }),
  });

  if (!res.ok) {
    throw new ProviderHttpError(res.status);
  }

  let json: { choices?: Array<{ message?: { content?: string } }> };
  try {
    json = await res.json() as typeof json;
  } catch {
    throw new ProviderResponseError(res.status, "invalid_json");
  }
  
  const text = json.choices?.[0]?.message?.content ?? "";
  if (!text) throw new ProviderResponseError(res.status, "empty_response");
  
  return new ProviderResponse(res.status, text);
}

/** Run one isolated provider request for the developer benchmark; never persists its result. */
export async function benchmarkMenuWithProvider(input: {
  bytes: Uint8Array;
  base64Data?: string;
  mimeType: string;
  model: string;
  provider: "gemini" | "groq";
  timeoutMs?: number;
}) {
  const timeoutMs = input.timeoutMs ?? 40_000;
  if (input.provider === "groq" && input.mimeType === "application/pdf") {
    return {
      model: input.model,
      status: null,
      latencyMs: 0,
      outcome: "unsupported_pdf",
      itemCount: null,
      categoryCount: null,
      unpricedItems: null,
    };
  }

  const started = Date.now();
  const deadline = started + timeoutMs;
  const base64Data = input.base64Data ?? Buffer.from(input.bytes).toString("base64");
  const result = await attemptExtraction(
    input.model,
    (signal) => input.provider === "gemini"
      ? extractWithGemini(base64Data, input.mimeType, input.model, signal)
      : extractWithGroq(base64Data, input.mimeType, signal),
    { maxAttempts: 1, timeoutMs, deadline }
  );
  const attempt = result.attempts[0];
  const statusMatch = attempt?.outcome.match(/http_(\d{3})/);
  if (!result.success) {
    return {
      model: input.model,
      status: statusMatch ? Number(statusMatch[1]) : null,
      latencyMs: attempt?.latencyMs ?? Date.now() - started,
      outcome: attempt?.outcome ?? "request_not_run",
      itemCount: null,
      categoryCount: null,
      unpricedItems: null,
    };
  }

  const items = result.data.categories.flatMap((category) => category.items);
  return {
    model: input.model,
    status: statusMatch ? Number(statusMatch[1]) : null,
    latencyMs: attempt?.latencyMs ?? Date.now() - started,
    outcome: attempt?.outcome ?? "success",
    itemCount: items.length,
    categoryCount: result.data.categories.length,
    unpricedItems: items.filter((item) => item.price === null || item.price === 0).length,
  };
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
  signal?: AbortSignal;
}): Promise<MenuExtractionResult> {
  // Check cache first if restaurant ID provided
  if (input.restaurantId) {
    const fileHash = computeFileHash(input.bytes);
    const cached = await checkExtractionCache(fileHash, input.restaurantId);
    if (cached) {
      return { menu: annotateConfidenceFlags(cached), provider: "cache", attempt: 0, attempts: [] };
    }
  }
  
  // PDFs are sent directly to Gemini as inline data; no local PDF parser is bundled.
  const base64Data = Buffer.from(input.bytes).toString("base64");
  const deadline = Date.now() + 55_000;
  const geminiPrimary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
  const geminiFallbacks = (process.env.GEMINI_FALLBACK_MODELS || process.env.GEMINI_FALLBACK_MODEL || "")
    .split(",").map((model) => model.trim()).filter((model) => model && model !== geminiPrimary);
  const safeGeminiLabel = (model: string) => /^gemini-[a-z0-9.-]{1,64}$/i.test(model) ? model : "gemini-custom";
  const attempts: ProviderAttempt[] = [];

  async function tryGemini(model: string) {
    const label = safeGeminiLabel(model);
    const unavailableUntil = unavailableGeminiUntil.get(model) ?? 0;
    if (unavailableUntil > Date.now()) {
      const isNotFound = unavailableGeminiReason.get(model) === "http_404";
      const skipped: ProviderAttempt = {
        provider: label,
        attempt: 0,
        outcome: isNotFound ? "http_404_cached" : "http_5xx_timeout_cached",
        latencyMs: 0,
      };
      attempts.push(skipped);
      console.info("[Menu Extraction] provider skipped", { ...skipped, code: "MODEL_UNAVAILABLE_10M" });
      return null;
    }

    const result = await attemptExtraction(
      label,
      (signal) => extractWithGemini(base64Data, input.mimeType, model, signal),
      { timeoutMs: 20_000, deadline, signal: input.signal }
    );
    attempts.push(...result.attempts);
    if (result.attempts.some((entry) => entry.outcome === "http_404")) {
      unavailableGeminiUntil.set(model, Date.now() + GEMINI_NOT_FOUND_COOLDOWN_MS);
      unavailableGeminiReason.set(model, "http_404");
      consecutiveTransientFailures.delete(model);
      console.warn("[Menu Extraction] model marked unavailable", {
        provider: label,
        code: "http_404",
        cooldownSeconds: 600,
      });
    } else {
      for (const entry of result.attempts) {
        const transientFailure = /^http_5\d\d(?:_|$)/.test(entry.outcome) || /_timeout$/.test(entry.outcome);
        const failures = transientFailure ? (consecutiveTransientFailures.get(model) ?? 0) + 1 : 0;
        if (transientFailure) consecutiveTransientFailures.set(model, failures);
        else consecutiveTransientFailures.delete(model);
        if (failures >= 2) {
          unavailableGeminiUntil.set(model, Date.now() + GEMINI_TRANSIENT_COOLDOWN_MS);
          unavailableGeminiReason.set(model, "http_5xx_timeout");
          consecutiveTransientFailures.delete(model);
          console.warn("[Menu Extraction] model temporarily unavailable", {
            provider: label,
            code: "TRANSIENT_FAILURES_2",
            cooldownSeconds: 180,
          });
        }
      }
      if (result.success) {
        unavailableGeminiUntil.delete(model);
        unavailableGeminiReason.delete(model);
        consecutiveTransientFailures.delete(model);
      }
    }
    return result.success
      ? { menu: result.data, provider: result.provider, attempt: result.attempt }
      : null;
  }
  
  // Try Gemini primary (vision)
  if (process.env.GEMINI_API_KEY) {
    const result = await tryGemini(geminiPrimary);
    if (result) return { ...result, attempts };
  }
  
  // Try configured Gemini fallbacks in order (vision).
  if (process.env.GEMINI_API_KEY) {
    for (const model of geminiFallbacks) {
      const result = await tryGemini(model);
      if (result) return { ...result, attempts };
      if (input.signal?.aborted || Date.now() >= deadline) break;
    }
  }
  
  // Try Groq (vision)
  if (input.mimeType !== "application/pdf" && process.env.GROQ_API_KEY) {
    const result = await attemptExtraction(
      "qwen/qwen3.8-27b",
      (signal) => extractWithGroq(base64Data, input.mimeType, signal),
      { timeoutMs: 30_000, deadline, signal: input.signal }
    );
    attempts.push(...result.attempts);
    if (result.success) return { menu: result.data, provider: result.provider, attempt: result.attempt, attempts };
  }
  
  // All providers failed - check if mock is allowed
  if (process.env.AI_PROVIDER === "mock" && process.env.NODE_ENV !== "production") {
    console.log("[Menu Extraction] All providers failed, using mock data");
    return { menu: getMockExtractedMenu(input.filename), provider: "mock", attempt: 1, attempts };
  }
  
  // No providers available or all failed
  throw new MenuExtractionFailedError(attempts);
}

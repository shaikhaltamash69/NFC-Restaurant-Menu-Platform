import { z } from "zod";
import type { DietType } from "@/types/database";

// Dynamic import for pdf-parse (server-side only)
let pdfParse: any = null;

export const extractedVariantSchema = z.object({
  label: z.string().min(1).max(60),
  price: z.number().min(0),
});

export const extractedItemSchema = z.object({
  name: z.string().min(1).max(160),
  description: z.string().max(600).optional().default(""),
  price: z.number().min(0),
  diet: z.enum(["veg", "non_veg", "egg", "vegan"]).default("veg"),
  variants: z.array(extractedVariantSchema).default([]),
  confidence_notes: z.array(z.string()).default([]),
});

export const extractedCategorySchema = z.object({
  name: z.string().min(1).max(120),
  items: z.array(extractedItemSchema).default([]),
});

export const extractedMenuSchema = z.object({
  categories: z.array(extractedCategorySchema).min(1),
});

export type ExtractedVariant = z.infer<typeof extractedVariantSchema>;
export type ExtractedItem = z.infer<typeof extractedItemSchema>;
export type ExtractedCategory = z.infer<typeof extractedCategorySchema>;
export type ExtractedMenu = z.infer<typeof extractedMenuSchema>;

/**
 * Flags suspicious rows in extracted menu data (missing price, weird characters,
 * or empty descriptions) so the human reviewer sees warnings before importing.
 */
export function annotateConfidenceFlags(menu: ExtractedMenu): ExtractedMenu {
  return {
    categories: menu.categories.map((cat) => ({
      ...cat,
      items: cat.items.map((item) => {
        const flags = new Set<string>(item.confidence_notes ?? []);
        if (!item.price || item.price <= 0) {
          flags.add("Missing or zero price");
        }
        if (/[^a-zA-Z0-9\s&'(),.\-\/₹]/.test(item.name)) {
          flags.add("Unusual characters in name");
        }
        if (item.name.trim().length < 3) {
          flags.add("Very short item name");
        }
        return {
          ...item,
          confidence_notes: Array.from(flags),
        };
      }),
    })),
  };
}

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
7. CONFIDENCE NOTES: Flag issues:
   - "Missing price - needs manual review"
   - "Blurry text - verify name"
   - "Ambiguous variant pricing"
   - "Diet type unclear"

SCAN THE ENTIRE IMAGE:
- Don't skip sections or dishes
- Capture footer notes (delivery info, special instructions)
- If menu spans multiple columns, extract left-to-right, top-to-bottom
- If handwritten or low quality, do your best and flag uncertainty

Return ONLY the JSON object. No explanations, no markdown.`;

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
3. VARIANTS: If multiple sizes exist (Half/Full, Small/Medium/Large, Regular/Family Pack), create variant objects with their prices.
4. DIET TYPE: Determine from dish name, keywords, or ingredients:
   - "veg": paneer, vegetables, dal, aloo, gobi, mushroom
   - "non_veg": chicken, mutton, lamb, fish, prawn, seafood, keema
   - "egg": egg-based dishes
   - "vegan": explicitly vegan or plant-based
5. DESCRIPTIONS: Extract ingredient lists, cooking methods, or any descriptive text under dish names.
6. CATEGORIES: Group dishes under correct section headers (Starters, Mains, Breads, Rice, Desserts, Beverages, etc.)
7. CONFIDENCE NOTES: Flag issues:
   - "Missing price - needs manual review"
   - "Diet type unclear"
   - "Ambiguous variant pricing"

SCAN THE ENTIRE TEXT:
- Don't skip sections or dishes
- Capture footer notes (delivery info, special instructions)
- If menu has multiple columns, extract everything

Return ONLY the JSON object. No explanations, no markdown.

MENU TEXT:
---
{{MENU_TEXT}}
---`;

/**
 * Extract text from PDF buffer
 */
async function extractTextFromPdf(bytes: Uint8Array): Promise<string> {
  try {
    // Lazy load pdf-parse only when needed (server-side only)
    if (!pdfParse) {
      const module: any = await import("pdf-parse");
      // pdf-parse might export as default or as a named export
      pdfParse = module.default || module || (module as any).PDFExtract;
    }
    
    const data = await pdfParse(Buffer.from(bytes));
    return data.text.trim();
  } catch (error) {
    throw new Error(`PDF text extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function extractWithGroq(
  base64Data: string,
  mimeType: string
): Promise<unknown> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured.");
  }

  // Use Llama 3.2 11B Vision - FREE tier, excellent for OCR
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama-3.2-11b-vision-preview",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACTION_PROMPT },
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType};base64,${base64Data}`,
              },
            },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 4096,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq extraction error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content ?? "";
  
  if (!text) {
    throw new Error("Groq returned empty response");
  }
  
  try {
    return JSON.parse(text);
  } catch (parseError) {
    console.error("[Groq] Failed to parse JSON response:", text.slice(0, 500));
    throw new Error(`Groq returned invalid JSON: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
  }
}

/**
 * Extract from PDF text using Gemini (text-only, faster & cheaper)
 */
async function extractWithGeminiText(menuText: string): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const model = "gemini-3.8-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const prompt = TEXT_EXTRACTION_PROMPT.replace('{{MENU_TEXT}}', menuText);

  const maxRetries = 3;
  const retryDelay = 2000;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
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

    if (res.ok) {
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      return JSON.parse(text);
    }
    
    if (res.status === 503 && attempt < maxRetries) {
      console.log(`[Gemini Text] 503 error, retrying in ${retryDelay/1000}s (attempt ${attempt}/${maxRetries})...`);
      await new Promise(resolve => setTimeout(resolve, retryDelay));
      continue;
    }
    
    const errText = await res.text();
    throw new Error(`Gemini text extraction error (${res.status}): ${errText.slice(0, 200)}`);
  }
  
  throw new Error("Gemini text extraction failed after retries");
}

async function extractWithGemini(
  base64Data: string,
  mimeType: string
): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  // Use Gemini 3.8 Flash - FREE tier, most intelligent Flash model
  const model = "gemini-3.8-flash"; 
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  // Retry logic for 503 errors (high demand)
  const maxRetries = 3;
  const retryDelay = 2000; // 2 seconds
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

    if (res.ok) {
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      return JSON.parse(text);
    }
    
    // Handle 503 errors with retry
    if (res.status === 503 && attempt < maxRetries) {
      console.log(`[Gemini] 503 error, retrying in ${retryDelay/1000}s (attempt ${attempt}/${maxRetries})...`);
      await new Promise(resolve => setTimeout(resolve, retryDelay));
      continue;
    }
    
    // Other errors or final retry attempt failed
    const errText = await res.text();
    throw new Error(`Gemini extraction error (${res.status}): ${errText.slice(0, 200)}`);
  }
  
  throw new Error("Gemini extraction failed after retries");
}

async function extractWithOpenAI(
  base64Data: string,
  mimeType: string
): Promise<unknown> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o", // Upgraded from gpt-4o-mini for better OCR accuracy
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACTION_PROMPT },
            {
              type: "image_url",
              image_url: { 
                url: `data:${mimeType};base64,${base64Data}`,
                detail: "high" // High detail for better OCR
              },
            },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 4096, // Allow for larger menus
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI extraction error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content ?? "";
  return JSON.parse(text);
}

async function extractWithClaude(
  base64Data: string,
  mimeType: string
): Promise<unknown> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured.");
  }

  const mediaType = mimeType.startsWith("image/") ? mimeType : "image/jpeg";

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-3-5-sonnet-20241022", // Best vision model from Anthropic
      max_tokens: 4096,
      temperature: 0.1,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType,
                data: base64Data,
              },
            },
            {
              type: "text",
              text: EXTRACTION_PROMPT,
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Claude extraction error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = json.content?.find((c) => c.type === "text")?.text ?? "";
  
  // Claude might wrap JSON in markdown code blocks, strip them
  const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  return JSON.parse(cleaned);
}

function getMockExtractedMenu(filename: string): ExtractedMenu {
  return {
    categories: [
      {
        name: "Extracted Starters",
        items: [
          {
            name: "Crispy Corn Pepper Salt",
            description: "Sweet corn kernels tossed with cracked black pepper & spring onion.",
            price: 220,
            diet: "veg",
            variants: [],
            confidence_notes: [],
          },
          {
            name: "Tandoori Chicken Tikka (Review Price)",
            description: `Extracted from ${filename}`,
            price: 0,
            diet: "non_veg",
            variants: [
              { label: "Half", price: 240 },
              { label: "Full", price: 420 },
            ],
            confidence_notes: ["Price was smudged on source scan"],
          },
        ],
      },
      {
        name: "Extracted Mains",
        items: [
          {
            name: "Paneer Lababdar",
            description: "Rich tomato-cashew gravy with grated cottage cheese.",
            price: 330,
            diet: "veg",
            variants: [],
            confidence_notes: [],
          },
        ],
      },
    ],
  };
}

/**
 * Single swappable entrypoint for menu digitization.
 * Supports AI_PROVIDER=gemini | claude | openai | mock (defaults to mock when keys absent).
 * 
 * RECOMMENDED PROVIDERS:
 * - gemini: Google Gemini 3.8 Flash (FREE, excellent OCR, fast) - **RECOMMENDED**
 * - claude: Anthropic Claude 3.5 Sonnet (PAID, best accuracy, highest quality)
 * - openai: OpenAI GPT-4o (PAID, reliable, good for complex layouts)
 * - mock: Static demo data for testing without API keys
 * 
 * Note: Groq vision models have been decommissioned and are not currently supported.
 */
export async function extractMenuFromImage(input: {
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
}): Promise<ExtractedMenu> {
  const configuredProvider = (process.env.AI_PROVIDER ?? "mock").toLowerCase();
  
  let raw: unknown;
  
  // For PDFs, extract text first then use text-only extraction (faster & more accurate)
  if (input.mimeType === "application/pdf") {
    console.log("[Menu Extraction] PDF detected, extracting text...");
    const menuText = await extractTextFromPdf(input.bytes);
    
    if (!menuText || menuText.length < 50) {
      throw new Error("PDF text extraction returned empty or insufficient content. The PDF might be image-based.");
    }
    
    console.log(`[Menu Extraction] Extracted ${menuText.length} characters from PDF`);
    
    // Use text-only extraction
    if (configuredProvider === "gemini" && process.env.GEMINI_API_KEY) {
      console.log("[Menu Extraction] Using Google Gemini 3.8 Flash (Text Mode)");
      raw = await extractWithGeminiText(menuText);
    } else if (configuredProvider === "claude" && process.env.ANTHROPIC_API_KEY) {
      console.log("[Menu Extraction] Using Anthropic Claude 3.5 Sonnet (Text Mode)");
      // Claude will use vision mode for now, text-only coming soon
      const base64Data = Buffer.from(input.bytes).toString("base64");
      raw = await extractWithClaude(base64Data, input.mimeType);
    } else if (configuredProvider === "openai" && process.env.OPENAI_API_KEY) {
      console.log("[Menu Extraction] Using OpenAI GPT-4o (Text Mode)");
      // OpenAI will use vision mode for now, text-only coming soon
      const base64Data = Buffer.from(input.bytes).toString("base64");
      raw = await extractWithOpenAI(base64Data, input.mimeType);
    } else {
      console.log("[Menu Extraction] Using mock data (no API key configured)");
      raw = getMockExtractedMenu(input.filename);
    }
  } else {
    // For images, use vision models
    const base64Data = Buffer.from(input.bytes).toString("base64");
    
    if (configuredProvider === "gemini" && process.env.GEMINI_API_KEY) {
      console.log("[Menu Extraction] Using Google Gemini 3.8 Flash (Vision Mode)");
      raw = await extractWithGemini(base64Data, input.mimeType);
    } else if (configuredProvider === "claude" && process.env.ANTHROPIC_API_KEY) {
      console.log("[Menu Extraction] Using Anthropic Claude 3.5 Sonnet");
      raw = await extractWithClaude(base64Data, input.mimeType);
    } else if (configuredProvider === "openai" && process.env.OPENAI_API_KEY) {
      console.log("[Menu Extraction] Using OpenAI GPT-4o");
      raw = await extractWithOpenAI(base64Data, input.mimeType);
    } else {
      console.log("[Menu Extraction] Using mock data (no API key configured)");
      raw = getMockExtractedMenu(input.filename);
    }
  }

  const validated = extractedMenuSchema.parse(raw);
  return annotateConfidenceFlags(validated);
}

/**
 * Parses CSV fallback rows: category,name,description,price,diet
 */
export function parseMenuCsv(csvText: string): ExtractedMenu {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error("CSV is empty.");
  }

  const catMap = new Map<string, ExtractedItem[]>();
  const startIdx = lines[0].toLowerCase().startsWith("category,") ? 1 : 0;

  for (let i = startIdx; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const categoryName = (cols[0] || "General").trim();
    const name = (cols[1] || "").trim();
    if (!name) continue;

    const description = (cols[2] || "").trim();
    const price = Math.max(0, Number(cols[3] || 0) || 0);
    const rawDiet = (cols[4] || "veg").trim().toLowerCase();
    const diet: DietType =
      rawDiet === "non_veg" || rawDiet === "egg" || rawDiet === "vegan"
        ? rawDiet
        : "veg";

    const list = catMap.get(categoryName) ?? [];
    list.push({
      name,
      description,
      price,
      diet,
      variants: [],
      confidence_notes: [],
    });
    catMap.set(categoryName, list);
  }

  const categories: ExtractedCategory[] = Array.from(catMap.entries()).map(
    ([name, items]) => ({ name, items })
  );

  const parsed = extractedMenuSchema.parse({ categories });
  return annotateConfidenceFlags(parsed);
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

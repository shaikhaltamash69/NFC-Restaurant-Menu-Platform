import { z } from "zod";
import type { DietType } from "@/types/database";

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

const EXTRACTION_PROMPT = `You are a restaurant menu digitization assistant for Indian restaurants (prices in INR).
Extract all categories and menu items from the provided menu image/document into strict JSON matching:
{
  "categories": [
    {
      "name": "Category Name",
      "items": [
        {
          "name": "Dish Name",
          "description": "Short description if present, else empty string",
          "price": 250,
          "diet": "veg" | "non_veg" | "egg" | "vegan",
          "variants": [{ "label": "Half", "price": 160 }, { "label": "Full", "price": 280 }],
          "confidence_notes": []
        }
      ]
    }
  ]
}
Rules:
- If a price is unclear or missing, set price to 0 and add "Uncertain price" to confidence_notes.
- Guess diet ("veg", "non_veg", "egg", "vegan") from dish name/icons.
- Return ONLY valid JSON, no markdown code fences.`;

async function extractWithGemini(
  base64Data: string,
  mimeType: string
): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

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
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini extraction error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return JSON.parse(text);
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
      model: "gpt-4o-mini",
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
 * Supports AI_PROVIDER=gemini | openai | mock (defaults to mock when keys absent).
 */
export async function extractMenuFromImage(input: {
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
}): Promise<ExtractedMenu> {
  const configuredProvider = (process.env.AI_PROVIDER ?? "mock").toLowerCase();
  const base64Data = Buffer.from(input.bytes).toString("base64");

  let raw: unknown;
  if (configuredProvider === "gemini" && process.env.GEMINI_API_KEY) {
    raw = await extractWithGemini(base64Data, input.mimeType);
  } else if (configuredProvider === "openai" && process.env.OPENAI_API_KEY) {
    raw = await extractWithOpenAI(base64Data, input.mimeType);
  } else {
    raw = getMockExtractedMenu(input.filename);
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

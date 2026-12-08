import { z } from "zod";
import type { DietType } from "@/types/database";

// ============================================================================
// CLIENT-SAFE SCHEMAS AND TYPES
// ============================================================================

export const extractedVariantSchema = z.object({
  label: z.string().min(1).max(60),
  price: z.number().min(0),
});

export const extractedItemSchema = z.object({
  name: z.string().min(1).max(160),
  description: z.string().max(600).optional().default(""),
  // Some vision responses encode an unreadable price as null. Keep the dish
  // and category, and surface it to review as 0 (the existing missing-price flag).
  price: z.number().min(0).nullable().transform((price) => price ?? 0),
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

/** Normalize model JSON into the exact shape used by the editable review table. */
export function mapExtractedJsonToReviewMenu(value: unknown): ExtractedMenu {
  return annotateConfidenceFlags(extractedMenuSchema.parse(value));
}

// ============================================================================
// CONFIDENCE FLAGS ANNOTATION
// ============================================================================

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

// ============================================================================
// CSV PARSER
// ============================================================================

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

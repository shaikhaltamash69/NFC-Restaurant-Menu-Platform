import { describe, expect, it, vi, beforeAll } from "vitest";
import {
  annotateConfidenceFlags,
  parseMenuCsv,
} from "./menu-schema";

// Mock server-only to allow importing in tests
vi.mock("server-only", () => ({}));

// Set up mock environment for tests
beforeAll(() => {
  process.env.AI_PROVIDER = "mock";
});

describe("menu extraction & CSV parser", () => {
  it("extractMenuFromImage falls back cleanly to validated mock output", async () => {
    // Dynamically import to avoid server-only issues
    const { extractMenuFromImage } = await import("./menu-extraction");
    
    const result = await extractMenuFromImage({
      bytes: new Uint8Array([1, 2, 3]),
      mimeType: "image/jpeg",
      filename: "sample-menu.jpg",
    });

    expect(result.categories.length).toBeGreaterThan(0);
    const allItems = result.categories.flatMap((c) => c.items);
    expect(allItems.length).toBeGreaterThan(0);
    expect(allItems[0].confidence_notes).toContain("Mock data - not real extraction");
  });

  it("parseMenuCsv groups categories and flags missing prices", () => {
    const csv = [
      "category,name,description,price,diet",
      'Starters,"Masala Papad","Roasted papad with onion tomato",60,veg',
      'Starters,"Chicken 65","",0,non_veg',
      'Mains,"Dal Tadka","Yellow lentils with cumin",210,veg',
    ].join("\n");

    const menu = parseMenuCsv(csv);
    expect(menu.categories).toHaveLength(2);
    expect(menu.categories[0].items).toHaveLength(2);
    expect(menu.categories[0].items[1].diet).toBe("non_veg");
    expect(menu.categories[0].items[1].confidence_notes).toContain(
      "Missing or zero price"
    );
  });

  it("annotateConfidenceFlags detects unusual characters", () => {
    const flagged = annotateConfidenceFlags({
      categories: [
        {
          name: "Mains",
          items: [
            {
              name: "Paneer @@@###",
              description: "",
              price: 250,
              diet: "veg",
              variants: [],
              confidence_notes: [],
            },
          ],
        },
      ],
    });
    expect(flagged.categories[0].items[0].confidence_notes).toContain(
      "Unusual characters in name"
    );
  });
});

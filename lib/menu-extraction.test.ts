import { describe, expect, it } from "vitest";
import {
  annotateConfidenceFlags,
  extractMenuFromImage,
  parseMenuCsv,
} from "./menu-extraction";

describe("menu extraction & CSV parser", () => {
  it("extractMenuFromImage falls back cleanly to validated mock output", async () => {
    const result = await extractMenuFromImage({
      bytes: new Uint8Array([1, 2, 3]),
      mimeType: "image/jpeg",
      filename: "sample-menu.jpg",
    });

    expect(result.categories.length).toBeGreaterThan(0);
    const allItems = result.categories.flatMap((c) => c.items);
    const zeroPriceItem = allItems.find((i) => i.price === 0);
    expect(zeroPriceItem?.confidence_notes).toContain("Missing or zero price");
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

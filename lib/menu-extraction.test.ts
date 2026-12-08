import { describe, expect, it, vi, beforeAll } from "vitest";
import {
  annotateConfidenceFlags,
  mapExtractedJsonToReviewMenu,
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

    expect(result.provider).toBe("mock");
    expect(result.attempt).toBe(1);
    expect(result.menu.categories.length).toBeGreaterThan(0);
    const allItems = result.menu.categories.flatMap((c) => c.items);
    expect(allItems.length).toBeGreaterThan(0);
    expect(allItems[0].confidence_notes).toContain("Mock data - not real extraction");
  });

  it("returns sanitized provider attempts and identifies the successful vision model", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-test-model");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "gemini-test-model");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response("private response body", { status: 401 }))
      .mockResolvedValueOnce(Response.json({
        choices: [{ message: { content: JSON.stringify({ categories: [{ name: "Mains", items: [{ name: "Dal", price: null }] }] }) } }],
      })));

    const { extractMenuFromImage } = await import("./menu-extraction");
    const result = await extractMenuFromImage({
      bytes: new Uint8Array([1, 2, 3]),
      mimeType: "image/jpeg",
      filename: "menu.jpg",
    });

    expect(result.provider).toBe("qwen/qwen3.8-27b");
    expect(result.attempt).toBe(1);
    expect(result.attempts).toEqual([
      { provider: "gemini-test-model", attempt: 1, outcome: "http_401" },
      { provider: "qwen/qwen3.8-27b", attempt: 1, outcome: "http_200_success" },
    ]);
    expect(result.menu.categories[0].items[0].price).toBe(0);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does not retry a missing Gemini model and caches its 404 for the isolate", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-missing-cooldown-test");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("NODE_ENV", "test");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("ignored", { status: 404 }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: JSON.stringify({ categories: [{ name: "Mains", items: [{ name: "Dal", price: 10 }] }] }) } }] }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: JSON.stringify({ categories: [{ name: "Mains", items: [{ name: "Dal", price: 10 }] }] }) } }] }));
    vi.stubGlobal("fetch", fetchMock);

    const { extractMenuFromImage } = await import("./menu-extraction");
    const input = { bytes: new Uint8Array([4, 5, 6]), mimeType: "image/jpeg", filename: "menu.jpg" };
    const first = await extractMenuFromImage(input);
    const second = await extractMenuFromImage(input);

    expect(first.attempts[0]).toEqual({ provider: "gemini-missing-cooldown-test", attempt: 1, outcome: "http_404" });
    expect(second.attempts[0]).toEqual({ provider: "gemini-missing-cooldown-test", attempt: 0, outcome: "http_404_cached" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("retries a Gemini 503 once and records the HTTP status on both attempts", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-retry-503-test");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("NODE_ENV", "test");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("ignored", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ categories: [{ name: "Mains", items: [{ name: "Dal", price: 10 }] }] }) }] } }],
      }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const { extractMenuFromImage } = await import("./menu-extraction");
    const result = await extractMenuFromImage({ bytes: new Uint8Array([7]), mimeType: "image/jpeg", filename: "menu.jpg" });

    expect(result.provider).toBe("gemini-retry-503-test");
    expect(result.attempts.map(({ outcome }) => outcome)).toEqual(["http_503", "http_200_success"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("maps extracted names, categories and null prices into review rows", () => {
    const review = mapExtractedJsonToReviewMenu({
      categories: [{ name: "Starters", items: [
        { name: "Paneer Tikka", description: "Chargrilled", price: 240, diet: "veg" },
        { name: "Hara Bhara Kebab", description: "", price: null, diet: "veg" },
      ] }],
    });

    expect(review.categories[0].name).toBe("Starters");
    expect(review.categories[0].items.map(({ name }) => name)).toEqual(["Paneer Tikka", "Hara Bhara Kebab"]);
    expect(review.categories[0].items.map(({ price }) => price)).toEqual([240, 0]);
    expect(review.categories[0].items[1].confidence_notes).toContain("Missing or zero price");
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

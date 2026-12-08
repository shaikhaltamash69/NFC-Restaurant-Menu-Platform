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
    vi.stubEnv("GEMINI_FALLBACK_MODELS", "");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "gemini-test-model");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("NODE_ENV", "test");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("private response body", { status: 401 }))
      .mockResolvedValueOnce(Response.json({
        choices: [{ message: { content: JSON.stringify({ categories: [{ name: "Mains", items: [{ name: "Dal", price: null }] }] }) } }],
      }));
    vi.stubGlobal("fetch", fetchMock);

    const { extractMenuFromImage } = await import("./menu-extraction");
    const result = await extractMenuFromImage({
      bytes: new Uint8Array([1, 2, 3]),
      mimeType: "image/jpeg",
      filename: "menu.jpg",
    });

    expect(result.provider).toBe("qwen/qwen3.8-27b");
    expect(result.attempt).toBe(1);
    expect(result.attempts).toMatchObject([
      { provider: "gemini-test-model", attempt: 1, outcome: "http_401" },
      { provider: "qwen/qwen3.8-27b", attempt: 1, outcome: "http_200_success" },
    ]);
    expect(result.attempts.every(({ latencyMs }) => latencyMs >= 0)).toBe(true);
    const groqBody = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(groqBody.reasoning_effort).toBe("none");
    expect(groqBody.response_format).toEqual({ type: "json_object" });
    expect(result.menu.categories[0].items[0].price).toBe(0);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does not retry a missing Gemini model and caches its 404 for the isolate", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-missing-cooldown-test");
    vi.stubEnv("GEMINI_FALLBACK_MODELS", "");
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

    expect(first.attempts[0]).toMatchObject({ provider: "gemini-missing-cooldown-test", attempt: 1, outcome: "http_404" });
    expect(second.attempts[0]).toMatchObject({ provider: "gemini-missing-cooldown-test", attempt: 0, outcome: "http_404_cached", latencyMs: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("cools a Gemini model for three minutes after two consecutive overload responses", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-transient-cooldown-test");
    vi.stubEnv("GEMINI_FALLBACK_MODELS", "");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("NODE_ENV", "test");
    const validGroq = () => Response.json({ choices: [{ message: { content: JSON.stringify({ categories: [{ name: "Mains", items: [{ name: "Dal", price: 10 }] }] }) } }] });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("ignored", { status: 503 }))
      .mockResolvedValueOnce(new Response("ignored", { status: 503 }))
      .mockImplementationOnce(async () => validGroq())
      .mockImplementationOnce(async () => validGroq());
    vi.stubGlobal("fetch", fetchMock);

    const { extractMenuFromImage } = await import("./menu-extraction");
    const input = { bytes: new Uint8Array([6]), mimeType: "image/jpeg", filename: "cooldown.jpg" };
    const first = await extractMenuFromImage(input);
    const second = await extractMenuFromImage(input);

    expect(first.provider).toBe("qwen/qwen3.8-27b");
    expect(first.attempts.map(({ outcome }) => outcome)).toEqual(["http_503", "http_503", "http_200_success"]);
    expect(second.attempts[0]).toMatchObject({ provider: "gemini-transient-cooldown-test", outcome: "http_5xx_timeout_cached", attempt: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(4);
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

  it("uses the documented lowest thinking field for selected Gemini 3 models", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.8-flash");
    vi.stubEnv("GEMINI_FALLBACK_MODELS", "gemini-3.1-flash-lite");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("NODE_ENV", "test");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("ignored", { status: 401 }))
      .mockResolvedValueOnce(new Response("ignored", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    const { extractMenuFromImage, MenuExtractionFailedError } = await import("./menu-extraction");
    await expect(extractMenuFromImage({ bytes: new Uint8Array([9]), mimeType: "image/jpeg", filename: "thinking.jpg" }))
      .rejects.toBeInstanceOf(MenuExtractionFailedError);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string).generationConfig.thinkingConfig)
      .toEqual({ thinkingLevel: "LOW" });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).generationConfig.thinkingConfig)
      .toEqual({ thinkingLevel: "MINIMAL" });
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("tries configured Gemini fallbacks in order before Groq and skips a duplicate primary", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-primary-test");
    vi.stubEnv("GEMINI_FALLBACK_MODELS", "gemini-3.5-flash-one, gemini-3.5-flash-two, gemini-primary-test");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("NODE_ENV", "test");
    const valid = Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ categories: [{ name: "Mains", items: [{ name: "Dal", price: 10 }] }] }) }] } }] });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("ignored", { status: 401 }))
      .mockResolvedValueOnce(new Response("ignored", { status: 503 }))
      .mockResolvedValueOnce(new Response("ignored", { status: 503 }))
      .mockResolvedValueOnce(valid);
    vi.stubGlobal("fetch", fetchMock);

    const { extractMenuFromImage } = await import("./menu-extraction");
    const result = await extractMenuFromImage({ bytes: new Uint8Array([8]), mimeType: "image/jpeg", filename: "fallback.jpg" });

    expect(result.provider).toBe("gemini-3.5-flash-two");
    expect(result.attempts.map(({ provider, outcome }) => [provider, outcome])).toEqual([
      ["gemini-primary-test", "http_401"],
      ["gemini-3.5-flash-one", "http_503"],
      ["gemini-3.5-flash-one", "http_503"],
      ["gemini-3.5-flash-two", "http_200_success"],
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const requestBody = JSON.parse(fetchMock.mock.calls[3][1].body as string);
    expect(requestBody.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "MINIMAL" });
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

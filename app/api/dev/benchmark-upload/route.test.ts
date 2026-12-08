import { afterEach, describe, expect, it, vi } from "vitest";

const { query, benchmarkMenuWithProvider, downloadMenuFile } = vi.hoisted(() => ({
  query: vi.fn(),
  benchmarkMenuWithProvider: vi.fn(),
  downloadMenuFile: vi.fn(),
}));

vi.mock("../../../../lib/auth-context", () => ({
  requireDevContext: vi.fn().mockResolvedValue({ userId: "developer-test", role: "developer" }),
}));
vi.mock("../../../../lib/db", () => ({ getDb: () => ({ query }) }));
vi.mock("../../../../lib/storage", () => ({ downloadMenuFile }));
vi.mock("../../../../lib/menu-extraction", () => ({ benchmarkMenuWithProvider }));

describe("POST /api/dev/benchmark-upload", () => {
  afterEach(() => {
    query.mockReset();
    benchmarkMenuWithProvider.mockReset();
    downloadMenuFile.mockReset();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("benchmarks selected upload models in configured order and returns counts only", async () => {
    vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash");
    vi.stubEnv("GEMINI_FALLBACK_MODELS", "gemini-3.1-flash-lite,gemini-3.8-flash");
    query.mockResolvedValue({ rows: [{ id: "upload-1", restaurant_id: "restaurant-1", file_url: "menus/test.jpg", file_type: "image/jpeg" }] });
    downloadMenuFile.mockResolvedValue(Buffer.from([1, 2, 3]));
    benchmarkMenuWithProvider.mockImplementation(async ({ model, provider }) => ({
      model,
      provider,
      status: 200,
      latencyMs: 123,
      outcome: "http_200_success",
      itemCount: 4,
      categoryCount: 2,
      unpricedItems: 1,
      // This value must never enter the benchmark response.
      extractedMenu: { secretDishName: "must-not-leak" },
    }));

    const { POST } = await import("./route");
    const response = await POST(new Request("https://example.test/api/dev/benchmark-upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ restaurantId: "restaurant-1", uploadId: "upload-1" }),
    }) as never);
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("restaurant_id = $2"), ["upload-1", "restaurant-1"]);
    expect(benchmarkMenuWithProvider.mock.calls.map(([input]) => [input.model, input.provider])).toEqual([
      ["gemini-3.5-flash", "gemini"],
      ["gemini-3.1-flash-lite", "gemini"],
      ["gemini-3.8-flash", "gemini"],
      ["qwen/qwen3.8-27b", "groq"],
    ]);
    expect(result.benchmarks[0]).toMatchObject({ status: 200, latencyMs: 123, itemCount: 4, categoryCount: 2, unpricedItems: 1 });
    expect(JSON.stringify(result)).not.toContain("must-not-leak");
  });
});

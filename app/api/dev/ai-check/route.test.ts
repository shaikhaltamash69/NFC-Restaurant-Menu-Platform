import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../../../../lib/auth-context", () => ({
  requireDevContext: vi.fn().mockResolvedValue({ role: "developer" }),
}));

describe("/api/dev/ai-check", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns model IDs, status codes and latency without credentials or provider bodies", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-secret");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.8-flash");
    vi.stubEnv("GEMINI_FALLBACK_MODELS", "");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "");
    vi.stubEnv("GROQ_API_KEY", "test-groq-secret");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ models: [
        { name: "models/gemini-3.8-flash", supportedGenerationMethods: ["generateContent"] },
        { name: "models/gemini-text-only", supportedGenerationMethods: ["countTokens"] },
      ] }))
      .mockResolvedValueOnce(Response.json({ private: "do-not-return" }))
      .mockResolvedValueOnce(Response.json({ private: "do-not-return" }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "qwen/qwen3.8-27b" }] }))
      .mockResolvedValueOnce(Response.json({ private: "do-not-return" }))
      .mockResolvedValueOnce(Response.json({ private: "do-not-return" }));
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("./route");
    const response = await GET();
    const result = await response.json();

    expect(result.gemini.listStatus).toBe(200);
    expect(result.gemini.models).toEqual(["gemini-3.8-flash"]);
    expect(result.gemini.configured[0]).toMatchObject({ model: "gemini-3.8-flash", available: true });
    expect(result.gemini.tests[0]).toMatchObject({ model: "gemini-3.8-flash", status: 200, reason: null });
    expect(result.gemini.tests[0].latencyMs).toEqual(expect.any(Number));
    expect(result.gemini.extractionConfigTests[0]).toMatchObject({ model: "gemini-3.8-flash", status: 200 });
    expect(Object.keys(result.gemini.extractionConfigTests[0]).sort()).toEqual(["latencyMs", "model", "status"]);
    expect(result.gemini.extractionConfigTests[0].latencyMs).toEqual(expect.any(Number));
    expect(result.groq.configured).toMatchObject({ model: "qwen/qwen3.8-27b", available: true });
    expect(result.groq.test).toMatchObject({ status: 200, reason: null });
    expect(result.groq.jsonTest).toMatchObject({ status: 200, reason: null });
    expect(JSON.stringify(result)).not.toContain("test-gemini-secret");
    expect(JSON.stringify(result)).not.toContain("test-groq-secret");
    expect(JSON.stringify(result)).not.toContain("do-not-return");
  });

  it("runs exactly one multimodal call per candidate and returns only safe status metadata", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-secret");
    const fetchMock = vi.fn().mockImplementation(async () => new Response("private provider payload", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("./route");
    const response = await POST();
    const result = await response.json();

    expect(result.candidates.map(({ model }: { model: string }) => model)).toEqual([
      "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash",
      "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-flash-lite-latest",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(8);
    for (const [, init] of fetchMock.mock.calls) {
      const body = JSON.parse(init.body);
      expect(body.contents[0].parts).toHaveLength(2);
      expect(body.contents[0].parts[0].text).toBe("Reply with the word ok");
      expect(body.contents[0].parts[1].inline_data.mime_type).toBe("image/png");
      expect(body.generationConfig.maxOutputTokens).toBeLessThanOrEqual(8);
    }
    expect(result.candidates.every(({ status, latencyMs, reason }: { status: number; latencyMs: number; reason: string }) => status === 503 && latencyMs >= 0 && reason === "http_5xx")).toBe(true);
    expect(JSON.stringify(result)).not.toContain("test-gemini-secret");
    expect(JSON.stringify(result)).not.toContain("private provider payload");
  });
});

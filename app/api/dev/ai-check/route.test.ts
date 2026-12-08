import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../lib/auth-context", () => ({
  requireDevContext: vi.fn().mockResolvedValue({ role: "developer" }),
}));

describe("GET /api/dev/ai-check", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("returns model IDs and status codes without returning credentials or provider bodies", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-secret");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.8-flash");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "");
    vi.stubEnv("GROQ_API_KEY", "test-groq-secret");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ models: [
        { name: "models/gemini-3.8-flash", supportedGenerationMethods: ["generateContent"] },
        { name: "models/gemini-text-only", supportedGenerationMethods: ["countTokens"] },
      ] }))
      .mockResolvedValueOnce(Response.json({ private: "do-not-return" }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "qwen/qwen3.8-27b" }] }))
      .mockResolvedValueOnce(Response.json({ private: "do-not-return" }));
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("./route");
    const response = await GET();
    const result = await response.json();

    expect(result.gemini.listStatus).toBe(200);
    expect(result.gemini.models).toEqual(["gemini-3.8-flash"]);
    expect(result.gemini.configured[0]).toMatchObject({ model: "gemini-3.8-flash", available: true });
    expect(result.gemini.tests).toEqual([{ model: "gemini-3.8-flash", status: 200, reason: null }]);
    expect(result.groq.configured).toMatchObject({ model: "qwen/qwen3.8-27b", available: true });
    expect(result.groq.test).toEqual({ status: 200, reason: null });
    expect(JSON.stringify(result)).not.toContain("test-gemini-secret");
    expect(JSON.stringify(result)).not.toContain("test-groq-secret");
    expect(JSON.stringify(result)).not.toContain("do-not-return");
  });
});

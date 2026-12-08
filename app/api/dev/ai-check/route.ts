import { NextResponse } from "next/server";
import { requireDevContext } from "../../../../lib/auth-context";

export const dynamic = "force-dynamic";

type JsonResponse = Record<string, unknown>;

function safeReason(status: number | null, error?: unknown) {
  if (status !== null) {
    if (status >= 200 && status < 300) return null;
    if ([400, 401, 403, 404, 429].includes(status)) return `http_${status}`;
    if (status >= 500) return "http_5xx";
    return "http_error";
  }
  if (error instanceof SyntaxError) return "invalid_json";
  if (error instanceof TypeError) return "network_error";
  if (error instanceof Error && /abort|timeout/i.test(error.name + error.message)) return "timeout";
  return error ? "request_error" : null;
}

async function fetchJson(url: string, init: RequestInit) {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    if (!response.ok) return { status: response.status, json: null as JsonResponse | null, reason: safeReason(response.status) };
    try {
      return { status: response.status, json: await response.json() as JsonResponse, reason: null as string | null };
    } catch (error) {
      return { status: response.status, json: null, reason: safeReason(null, error) };
    }
  } catch (error) {
    return { status: null, json: null, reason: safeReason(null, error) };
  }
}

async function testGeminiModel(model: string, apiKey: string) {
  const result = await fetchJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "Reply OK." }] }],
        generationConfig: { maxOutputTokens: 1 },
      }),
    }
  );
  return { model, status: result.status, reason: result.reason };
}

export async function GET() {
  await requireDevContext();

  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const groqKey = process.env.GROQ_API_KEY?.trim() ?? "";
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const fallback = process.env.GEMINI_FALLBACK_MODEL?.trim() || "";
  const groqModel = "qwen/qwen3.8-27b";

  const geminiList = geminiKey
    ? await fetchJson("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", {
        headers: { "x-goog-api-key": geminiKey },
      })
    : { status: null, json: null, reason: "missing_api_key" };
  const geminiModels = Array.isArray(geminiList.json?.models)
    ? (geminiList.json.models as Array<{ name?: unknown; supportedGenerationMethods?: unknown }>)
        .filter((model) => Array.isArray(model.supportedGenerationMethods) && model.supportedGenerationMethods.includes("generateContent"))
        .map((model) => typeof model.name === "string" ? model.name.replace(/^models\//, "") : "")
        .filter(Boolean)
    : [];
  const configuredGemini = [primary, fallback].filter(Boolean);
  const geminiTests = geminiKey
    ? await Promise.all(configuredGemini.map((model) => testGeminiModel(model, geminiKey)))
    : [];

  const groqList = groqKey
    ? await fetchJson("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${groqKey}` },
      })
    : { status: null, json: null, reason: "missing_api_key" };
  const groqModels = Array.isArray(groqList.json?.data)
    ? (groqList.json.data as Array<{ id?: unknown }>)
        .map((model) => typeof model.id === "string" ? model.id : "")
        .filter(Boolean)
    : [];
  const groqTest = groqKey
    ? await fetchJson("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${groqKey}` },
        body: JSON.stringify({ model: groqModel, messages: [{ role: "user", content: "OK" }], max_tokens: 1 }),
      })
    : { status: null, reason: "missing_api_key" };

  return NextResponse.json({
    gemini: {
      listStatus: geminiList.status,
      models: geminiModels,
      configured: [
        { role: "primary", model: primary, configured: true, available: geminiModels.includes(primary) },
        { role: "fallback", model: fallback, configured: Boolean(fallback), available: Boolean(fallback) && geminiModels.includes(fallback) },
      ],
      tests: geminiTests,
      reason: geminiList.reason,
    },
    groq: {
      listStatus: groqList.status,
      models: groqModels,
      configured: { model: groqModel, available: groqModels.includes(groqModel) },
      test: { status: groqTest.status, reason: groqTest.reason },
      reason: groqList.reason,
    },
  });
}

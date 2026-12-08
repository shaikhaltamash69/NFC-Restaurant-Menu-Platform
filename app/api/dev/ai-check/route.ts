import { NextResponse } from "next/server";
import { requireDevContext } from "../../../../lib/auth-context";
import { getGeminiGenerationConfig, MENU_EXTRACTION_PROMPT } from "../../../../lib/menu-extraction";

export const dynamic = "force-dynamic";

const CANDIDATE_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
] as const;

const ONE_PIXEL_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/O9sAAAAASUVORK5CYII=";

function safeReason(status: number | null, error?: unknown) {
  if (status !== null) {
    if (status >= 200 && status < 300) return null;
    if ([400, 401, 403, 404, 429].includes(status)) return `http_${status}`;
    if (status >= 500) return "http_5xx";
    return "http_error";
  }
  if (error instanceof Error && /abort|timeout/i.test(error.name + error.message)) return "timeout";
  if (error instanceof TypeError) return "network_error";
  return error ? "request_error" : null;
}

async function requestStatus(url: string, init: RequestInit, timeoutMs = 25_000) {
  const started = performance.now();
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    return { status: response.status, latencyMs: Math.round(performance.now() - started), reason: safeReason(response.status) };
  } catch (error) {
    return { status: null, latencyMs: Math.round(performance.now() - started), reason: safeReason(null, error) };
  }
}

async function fetchModelList(url: string, headers: HeadersInit) {
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
    if (!response.ok) return { status: response.status, json: null as Record<string, unknown> | null, reason: safeReason(response.status) };
    return { status: response.status, json: await response.json() as Record<string, unknown>, reason: null as string | null };
  } catch (error) {
    return { status: null, json: null, reason: safeReason(null, error) };
  }
}

async function testGeminiText(model: string, apiKey: string) {
  return {
    model,
    ...await requestStatus(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply OK." }] }],
          generationConfig: { ...getGeminiGenerationConfig(model), maxOutputTokens: 8 },
        }),
      }
    ),
  };
}

async function testGeminiExtractionConfig(model: string, apiKey: string) {
  const result = await requestStatus(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ parts: [
          { text: MENU_EXTRACTION_PROMPT },
          { inline_data: { mime_type: "image/png", data: ONE_PIXEL_PNG } },
        ] }],
        generationConfig: getGeminiGenerationConfig(model),
      }),
    },
    20_000
  );
  return {
    model,
    status: result.status,
    latencyMs: result.latencyMs,
  };
}

async function testGeminiCandidate(model: string, apiKey: string) {
  return {
    model,
    ...await requestStatus(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ parts: [
            { text: "Reply with the word ok" },
            { inline_data: { mime_type: "image/png", data: ONE_PIXEL_PNG } },
          ] }],
          generationConfig: { maxOutputTokens: 8 },
        }),
      }
    ),
  };
}

export async function GET() {
  await requireDevContext();

  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const groqKey = process.env.GROQ_API_KEY?.trim() ?? "";
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
  const fallbackModels = (process.env.GEMINI_FALLBACK_MODELS || process.env.GEMINI_FALLBACK_MODEL || "")
    .split(",").map((model) => model.trim()).filter(Boolean);
  const groqModel = "qwen/qwen3.8-27b";

  const geminiList = geminiKey
    ? await fetchModelList("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", { "x-goog-api-key": geminiKey })
    : { status: null, json: null, reason: "missing_api_key" };
  const geminiModels = Array.isArray(geminiList.json?.models)
    ? (geminiList.json.models as Array<{ name?: unknown; supportedGenerationMethods?: unknown }>)
        .filter((model) => Array.isArray(model.supportedGenerationMethods) && model.supportedGenerationMethods.includes("generateContent"))
        .map((model) => typeof model.name === "string" ? model.name.replace(/^models\//, "") : "")
        .filter(Boolean)
    : [];
  const configuredGemini = [...new Set([primary, ...fallbackModels])];
  const geminiTests = geminiKey ? await Promise.all(configuredGemini.map((model) => testGeminiText(model, geminiKey))) : [];
  const extractionConfigTests = geminiKey
    ? await Promise.all(configuredGemini.map((model) => testGeminiExtractionConfig(model, geminiKey)))
    : [];

  const groqList = groqKey
    ? await fetchModelList("https://api.groq.com/openai/v1/models", { Authorization: `Bearer ${groqKey}` })
    : { status: null, json: null, reason: "missing_api_key" };
  const groqModels = Array.isArray(groqList.json?.data)
    ? (groqList.json.data as Array<{ id?: unknown }>).map((model) => typeof model.id === "string" ? model.id : "").filter(Boolean)
    : [];
  const groqTest = groqKey
    ? await requestStatus("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${groqKey}` },
        body: JSON.stringify({ model: groqModel, messages: [{ role: "user", content: "OK" }], max_tokens: 1 }),
      })
    : { status: null, latencyMs: null, reason: "missing_api_key" };
  const groqJsonTest = groqKey
    ? await requestStatus("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${groqKey}` },
        body: JSON.stringify({ model: groqModel, messages: [{ role: "user", content: "Return JSON with ok set to true." }], max_tokens: 8, response_format: { type: "json_object" }, reasoning_effort: "none" }),
      })
    : { status: null, latencyMs: null, reason: "missing_api_key" };

  return NextResponse.json({
    gemini: {
      listStatus: geminiList.status,
      models: geminiModels,
      configured: [
        { role: "primary", model: primary, configured: true, available: geminiModels.includes(primary) },
        ...fallbackModels.map((model) => ({ role: "fallback", model, configured: true, available: geminiModels.includes(model) })),
      ],
      tests: geminiTests,
      extractionConfigTests,
      reason: geminiList.reason,
    },
    groq: {
      listStatus: groqList.status,
      models: groqModels,
      configured: { model: groqModel, available: groqModels.includes(groqModel) },
      test: groqTest,
      jsonTest: groqJsonTest,
      reason: groqList.reason,
    },
  });
}

export async function POST() {
  await requireDevContext();
  const key = process.env.GEMINI_API_KEY?.trim() ?? "";
  if (!key) return NextResponse.json({ error: "Gemini API key is not configured", candidates: [] }, { status: 200 });
  const candidates = await Promise.all(CANDIDATE_MODELS.map((model) => testGeminiCandidate(model, key)));
  return NextResponse.json({ candidates });
}

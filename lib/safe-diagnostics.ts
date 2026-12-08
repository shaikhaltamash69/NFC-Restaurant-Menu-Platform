export type StorageMethod = "PUT" | "GET" | "DELETE";
export type StorageDiagnosticCode =
  | `STORAGE_${StorageMethod}_403`
  | `STORAGE_${StorageMethod}_5xx`
  | `STORAGE_${StorageMethod}_FAILED`
  | "STORAGE_NETWORK"
  | "STORAGE_CONFIG_MISSING"
  | "STORAGE_CONFIG_INVALID"
  | "STORAGE_UNKNOWN_ERROR";

export class StorageRequestError extends Error {
  constructor(
    readonly method: StorageMethod,
    readonly status?: number,
    message = "Object storage request failed"
  ) {
    super(message);
    this.name = "StorageRequestError";
  }
}

export class StorageConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

export function getStorageDiagnosticCode(error: unknown, method: StorageMethod = "PUT"): StorageDiagnosticCode {
  void method;
  if (error instanceof StorageRequestError) {
    if (error.status === 403) return `STORAGE_${error.method}_403`;
    if (error.status !== undefined && error.status >= 500) return `STORAGE_${error.method}_5xx`;
    return `STORAGE_${error.method}_FAILED`;
  }
  const message = error instanceof Error ? error.message : "";
  if (error instanceof StorageConfigurationError || /invalid url|invalid header value|must be a valid https|must use https/i.test(message)) return "STORAGE_CONFIG_INVALID";
  if (/credentials are not configured|endpoint.*not configured/i.test(message)) return "STORAGE_CONFIG_MISSING";
  if (/fetch failed|socket|network/i.test(message)) return "STORAGE_NETWORK";
  return "STORAGE_UNKNOWN_ERROR";
}

export function sanitizeDiagnosticMessage(message: string): string {
  return message
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[redacted URL]")
    .replace(/(?:AKIA|ASIA)[A-Z0-9]{12,}/g, "[redacted key]")
    .replace(/\b(AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|DATABASE_URL(?:_UNPOOLED)?|NEON_AUTH_COOKIE_SECRET|GEMINI_API_KEY|GROQ_API_KEY|REVALIDATE_SECRET|ANALYTICS_SALT)\b\s*[=:]\s*[^\s,";}]*/gi, "$1=[redacted]")
    .replace(/\b(accessKeyId|secretAccessKey)\b\s*[=:]\s*[^\s,";}]*/gi, "$1=[redacted]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~-]+/gi, "$1[redacted]")
    .replace(/"?(api[_-]?key|secret|token|password|signature|credential)"?\s*[=:]\s*"?[^\s,";}]*/gi, "$1=[redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[redacted token]")
    .replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, "[redacted key]")
    .replace(/\b(?:sk|gsk)[-_][A-Za-z0-9_-]{12,}\b/gi, "[redacted key]")
    .slice(0, 500);
}

export function sanitizedError(error: unknown) {
  const value = error instanceof Error ? error : new Error("Unknown error");
  const stackFrames = value.stack?.split("\n").slice(1, 4).map(sanitizeDiagnosticMessage);
  return {
    name: value.name.slice(0, 80),
    message: sanitizeDiagnosticMessage(value.message),
    ...(stackFrames?.length ? { stackFrames } : {}),
  };
}

export function sanitizedErrorDetail(error: unknown): string {
  const value = error instanceof Error ? error : new Error("Unknown error");
  return `${value.name}: ${sanitizeDiagnosticMessage(value.message).slice(0, 120)}`;
}

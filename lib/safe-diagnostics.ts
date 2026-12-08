export type StorageMethod = "PUT" | "GET" | "DELETE";
export type StorageDiagnosticCode =
  | `STORAGE_${StorageMethod}_403`
  | `STORAGE_${StorageMethod}_5xx`
  | `STORAGE_${StorageMethod}_FAILED`
  | "STORAGE_NETWORK"
  | "STORAGE_SIGNING_ERROR"
  | "STORAGE_CONFIG_MISSING";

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

export function getStorageDiagnosticCode(error: unknown, method: StorageMethod = "PUT"): StorageDiagnosticCode {
  if (error instanceof StorageRequestError) {
    if (error.status === 403) return `STORAGE_${error.method}_403`;
    if (error.status !== undefined && error.status >= 500) return `STORAGE_${error.method}_5xx`;
    return `STORAGE_${error.method}_FAILED`;
  }
  const message = error instanceof Error ? error.message : "";
  if (/credentials are not configured|endpoint.*not configured/i.test(message)) return "STORAGE_CONFIG_MISSING";
  if (/fetch failed|socket|network/i.test(message)) return "STORAGE_NETWORK";
  return "STORAGE_SIGNING_ERROR";
}

export function sanitizeDiagnosticMessage(message: string): string {
  return message
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[redacted URL]")
    .replace(/(?:AKIA|ASIA)[A-Z0-9]{12,}/g, "[redacted key]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~-]+/gi, "$1[redacted]")
    .replace(/"?(api[_-]?key|secret|token|password|signature|credential)"?\s*[=:]\s*"?[^\s,";}]*/gi, "$1=[redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[redacted token]")
    .replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, "[redacted key]")
    .replace(/\b(?:sk|gsk)[-_][A-Za-z0-9_-]{12,}\b/gi, "[redacted key]")
    .slice(0, 500);
}

export function sanitizedError(error: unknown) {
  const value = error instanceof Error ? error : new Error("Unknown error");
  return {
    name: value.name.slice(0, 80),
    message: sanitizeDiagnosticMessage(value.message),
    ...(value.stack ? { stack: sanitizeDiagnosticMessage(value.stack) } : {}),
  };
}

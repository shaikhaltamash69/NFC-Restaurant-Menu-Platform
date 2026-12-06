const TRANSIENT_CODES = new Set([
  "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH", "ECONNREFUSED",
  "ENOTFOUND", "EAI_AGAIN", "57P01", "57P02", "57P03", "53300",
]);

export function isTransientReadError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = String(error.code);
  return TRANSIENT_CODES.has(code) || code.startsWith("08");
}

export async function retryTransientRead<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!isTransientReadError(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 300));
    return read();
  }
}

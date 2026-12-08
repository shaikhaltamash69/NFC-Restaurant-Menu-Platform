import { describe, expect, it } from "vitest";
import { getStorageDiagnosticCode, sanitizeDiagnosticMessage, StorageRequestError } from "./safe-diagnostics";

describe("safe storage diagnostics", () => {
  it("maps storage HTTP status codes to operation codes", () => {
    expect(getStorageDiagnosticCode(new StorageRequestError("PUT", 403))).toBe("STORAGE_PUT_403");
    expect(getStorageDiagnosticCode(new StorageRequestError("PUT", 501))).toBe("STORAGE_PUT_5xx");
    expect(getStorageDiagnosticCode(new StorageRequestError("GET", 404))).toBe("STORAGE_GET_FAILED");
  });
  it("classifies network failures and removes URL credentials and signatures", () => {
    expect(getStorageDiagnosticCode(new TypeError("fetch failed: socket closed"))).toBe("STORAGE_NETWORK");
    expect(sanitizeDiagnosticMessage("failed https://host.invalid/file?X-Amz-Signature=secret"))
      .toBe("failed [redacted URL]");
    expect(sanitizeDiagnosticMessage("Bearer abc.def token=supersecret")).toBe("Bearer [redacted] token=[redacted]");
    expect(sanitizeDiagnosticMessage('"apiKey":"AIzaSyExampleKeyLongEnoughToRedact123456"'))
      .toContain("[redacted]");
  });
});

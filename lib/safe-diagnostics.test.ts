import { describe, expect, it } from "vitest";
import { getStorageDiagnosticCode, sanitizeDiagnosticMessage, sanitizedError, sanitizedErrorDetail, StorageConfigurationError, StorageRequestError } from "./safe-diagnostics";

describe("safe storage diagnostics", () => {
  it("maps storage HTTP status codes to operation codes", () => {
    expect(getStorageDiagnosticCode(new StorageRequestError("PUT", 403))).toBe("STORAGE_PUT_403");
    expect(getStorageDiagnosticCode(new StorageRequestError("PUT", 501))).toBe("STORAGE_PUT_5xx");
    expect(getStorageDiagnosticCode(new StorageRequestError("GET", 404))).toBe("STORAGE_GET_FAILED");
  });
  it("classifies network failures and removes URL credentials and signatures", () => {
    expect(getStorageDiagnosticCode(new TypeError("fetch failed: socket closed"))).toBe("STORAGE_NETWORK");
    expect(getStorageDiagnosticCode(new TypeError("Invalid URL"))).toBe("STORAGE_CONFIG_INVALID");
    expect(getStorageDiagnosticCode(new TypeError("Invalid header value"))).toBe("STORAGE_CONFIG_INVALID");
    expect(getStorageDiagnosticCode(new StorageConfigurationError("AWS_ENDPOINT_URL_S3 must use HTTPS"))).toBe("STORAGE_CONFIG_INVALID");
    expect(getStorageDiagnosticCode(new Error("unclassified failure"))).toBe("STORAGE_UNKNOWN_ERROR");
    expect(sanitizeDiagnosticMessage("failed https://host.invalid/file?X-Amz-Signature=secret"))
      .toBe("failed [redacted URL]");
    expect(sanitizeDiagnosticMessage("Bearer abc.def token=supersecret")).toBe("Bearer [redacted] token=[redacted]");
    expect(sanitizeDiagnosticMessage('"apiKey":"AIzaSyExampleKeyLongEnoughToRedact123456"'))
      .toContain("[redacted]");
    expect(sanitizeDiagnosticMessage("AWS_SECRET_ACCESS_KEY=verysecret accessKeyId=anothersecret"))
      .toBe("AWS_SECRET_ACCESS_KEY=[redacted] accessKeyId=[redacted]");
    const error = new Error("https://host.invalid/?signature=secret");
    error.stack = "Error: test\n at one\n at two\n at three\n at four";
    expect(sanitizedErrorDetail(error)).toBe("Error: [redacted URL]");
    expect(sanitizedError(error).stackFrames).toHaveLength(3);
  });
});

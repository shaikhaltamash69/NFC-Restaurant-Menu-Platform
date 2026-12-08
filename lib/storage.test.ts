import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMenuFileUrl,
  getPresignedUploadUrl,
  getStorageEnvDiagnostics,
  normalizeStorageEnvValue,
  runMenuStorageCheck,
  uploadMenuFile,
} from "./storage";

const originalEnv = {
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
};

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalEnv.endpoint === undefined) delete process.env.AWS_ENDPOINT_URL_S3;
  else process.env.AWS_ENDPOINT_URL_S3 = originalEnv.endpoint;
  if (originalEnv.accessKeyId === undefined) delete process.env.AWS_ACCESS_KEY_ID;
  else process.env.AWS_ACCESS_KEY_ID = originalEnv.accessKeyId;
  if (originalEnv.secretAccessKey === undefined) delete process.env.AWS_SECRET_ACCESS_KEY;
  else process.env.AWS_SECRET_ACCESS_KEY = originalEnv.secretAccessKey;
  if (originalEnv.region === undefined) delete process.env.AWS_REGION;
  else process.env.AWS_REGION = originalEnv.region;
});

describe("Neon Object Storage presigned URLs", () => {
  it("trims trailing whitespace, removes one matching quote pair, and validates HTTPS endpoints", async () => {
    expect(normalizeStorageEnvValue("https://storage.example.invalid/\n")).toBe("https://storage.example.invalid/");
    expect(normalizeStorageEnvValue('  "https://storage.example.invalid/"  ')).toBe("https://storage.example.invalid/");
    process.env.AWS_ENDPOINT_URL_S3 = "storage.example.invalid";
    process.env.AWS_ACCESS_KEY_ID = "test-access-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";
    await expect(getPresignedUploadUrl("test.jpg")).rejects.toThrow("valid HTTPS URL");
  });

  it("uses normalized HTTPS endpoint and diagnostics reveal metadata only", async () => {
    process.env.AWS_ENDPOINT_URL_S3 = ' "https://storage.example.invalid///"\n';
    process.env.AWS_ACCESS_KEY_ID = " test-access-key\n";
    process.env.AWS_SECRET_ACCESS_KEY = "'test-secret-key' ";
    const url = new URL((await getPresignedUploadUrl("test.jpg")).url);
    expect(url.origin).toBe("https://storage.example.invalid");
    expect(url.pathname).toBe("/restaurant-assets/test.jpg");
    const diagnostics = getStorageEnvDiagnostics();
    expect(diagnostics.AWS_ENDPOINT_URL_S3).toMatchObject({
      present: true, leadingWhitespace: true, trailingWhitespace: true, leadingQuote: false, trailingQuote: false,
    });
    expect(JSON.stringify(diagnostics)).not.toContain("storage.example.invalid");
    expect(JSON.stringify(diagnostics)).not.toContain("test-secret-key");
  });

  it("checks the private storage PUT, GET, content, and DELETE without returning object data", async () => {
    process.env.AWS_ENDPOINT_URL_S3 = "https://storage.example.invalid";
    process.env.AWS_ACCESS_KEY_ID = "test-access-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";
    const content = new TextEncoder().encode("tapmenu storage diagnostic\n".padEnd(1024, "."));
    const methods: string[] = [];
    const paths: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      methods.push(request.method);
      paths.push(new URL(request.url).pathname);
      if (request.method === "GET") return new Response(content, { status: 200 });
      return new Response(null, { status: request.method === "PUT" ? 200 : 204 });
    }));

    await expect(runMenuStorageCheck()).resolves.toEqual({
      menuUploads: { putStatus: 200, getStatus: 200, deleteStatus: 204, errorCode: null },
      restaurantAssets: { putStatus: 200, getStatus: 200, deleteStatus: 204, errorCode: null },
      errorCode: null,
    });
    expect(methods).toEqual(["PUT", "GET", "DELETE", "PUT", "GET", "DELETE"]);
    expect(paths.some((path) => path.startsWith("/menu-uploads/diagnostic/"))).toBe(true);
    expect(paths.some((path) => path.startsWith("/restaurant-assets/diagnostic/"))).toBe(true);
  });

  it("returns a status code without exposing a failed storage response body", async () => {
    process.env.AWS_ENDPOINT_URL_S3 = "https://storage.example.invalid";
    process.env.AWS_ACCESS_KEY_ID = "test-access-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("secret response body", { status: 403 })));
    await expect(runMenuStorageCheck()).resolves.toEqual({
      menuUploads: { putStatus: 403, getStatus: 403, deleteStatus: 403, errorCode: "STORAGE_PUT_403" },
      restaurantAssets: { putStatus: 403, getStatus: 403, deleteStatus: 403, errorCode: "STORAGE_PUT_403" },
      errorCode: "STORAGE_PUT_403",
    });
  });

  it("creates a one-hour upload URL with the existing PUT response shape", async () => {
    process.env.AWS_ENDPOINT_URL_S3 = "https://storage.example.invalid";
    process.env.AWS_ACCESS_KEY_ID = "test-access-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";
    process.env.AWS_REGION = "us-east-1";

    const result = await getPresignedUploadUrl("restaurant/items/photo.webp");
    const url = new URL(result.url);

    expect(result.method).toBe("PUT");
    expect(url.pathname).toBe("/restaurant-assets/restaurant/items/photo.webp");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("3600");
    expect(url.searchParams.has("X-Amz-Signature")).toBe(true);
  });

  it("signs PUT bytes, retries a 501 once, and uses URL/init fetch", async () => {
    process.env.AWS_ENDPOINT_URL_S3 = "https://storage.example.invalid";
    process.env.AWS_ACCESS_KEY_ID = "test-access-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";

    const requests: Request[] = [];
    const inputs: Array<RequestInfo | URL> = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      inputs.push(input);
      const request = input instanceof Request ? input : new Request(input, init);
      requests.push(request);
      return new Response("NotImplemented", { status: 501 });
    }));

    await expect(
      uploadMenuFile("diagnostic/test.txt", Buffer.from([1, 2, 3]), "text/plain")
    ).rejects.toThrow("Object storage PUT returned HTTP 501");

    const expectedDigest = await crypto.subtle.digest(
      "SHA-256",
      new Uint8Array([1, 2, 3])
    );
    const expectedHash = Array.from(new Uint8Array(expectedDigest), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");

    expect(requests).toHaveLength(2);
    expect(typeof inputs[0]).toBe("string");
    expect(requests[0].headers.get("x-amz-content-sha256")).toBe(expectedHash);
    expect(requests[0].headers.get("x-amz-content-sha256")).not.toBe("UNSIGNED-PAYLOAD");
    expect(requests[0].headers.get("authorization")).toContain("x-amz-content-sha256");
  });

  it("creates a one-hour signed URL for private menu previews", async () => {
    process.env.AWS_ENDPOINT_URL_S3 = "https://storage.example.invalid";
    process.env.AWS_ACCESS_KEY_ID = "test-access-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";

    const url = new URL(await getMenuFileUrl("restaurant/menu.pdf", 3600));

    expect(url.pathname).toBe("/menu-uploads/restaurant/menu.pdf");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("3600");
    expect(url.searchParams.has("X-Amz-Signature")).toBe(true);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMenuFileUrl,
  getPresignedUploadUrl,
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
  it("checks the private storage PUT, GET, content, and DELETE without returning object data", async () => {
    process.env.AWS_ENDPOINT_URL_S3 = "https://storage.example.invalid";
    process.env.AWS_ACCESS_KEY_ID = "test-access-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";
    const content = new TextEncoder().encode("tapmenu storage diagnostic\n".padEnd(1024, "."));
    const methods: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      methods.push(request.method);
      if (request.method === "GET") return new Response(content, { status: 200 });
      return new Response(null, { status: request.method === "PUT" ? 200 : 204 });
    }));

    await expect(runMenuStorageCheck()).resolves.toEqual({
      putStatus: 200, getStatus: 200, deleteStatus: 204, errorCode: null,
    });
    expect(methods).toEqual(["PUT", "GET", "DELETE"]);
  });

  it("returns a status code without exposing a failed storage response body", async () => {
    process.env.AWS_ENDPOINT_URL_S3 = "https://storage.example.invalid";
    process.env.AWS_ACCESS_KEY_ID = "test-access-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("secret response body", { status: 403 })));
    await expect(runMenuStorageCheck()).resolves.toEqual({
      putStatus: 403, getStatus: null, deleteStatus: null, errorCode: "STORAGE_PUT_403",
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

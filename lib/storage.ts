import { AwsClient, AwsV4Signer } from "aws4fetch";
import {
  getStorageDiagnosticCode,
  StorageConfigurationError,
  StorageRequestError,
} from "./safe-diagnostics";

type StorageBucket = "restaurant-assets" | "menu-uploads";
const EMPTY_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

async function sha256Hex(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function normalizeStorageEnvValue(value: string | undefined) {
  let normalized = value?.trim() ?? "";
  if (normalized.length >= 2 &&
      ((normalized.startsWith('"') && normalized.endsWith('"')) ||
       (normalized.startsWith("'") && normalized.endsWith("'")))) {
    normalized = normalized.slice(1, -1).trim();
  }
  return normalized;
}

export function getStorageEnvDiagnostics() {
  const names = ["AWS_ENDPOINT_URL_S3", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION", "NEON_STORAGE_REGION"] as const;
  return Object.fromEntries(names.map((name) => {
    const value = process.env[name] ?? "";
    return [name, {
      present: value.length > 0,
      length: value.length,
      leadingWhitespace: /^\s/.test(value),
      trailingWhitespace: /\s$/.test(value),
      leadingQuote: /^["']/.test(value),
      trailingQuote: /["']$/.test(value),
    }];
  }));
}

function getStorageConfig() {
  const endpointValue = normalizeStorageEnvValue(process.env.AWS_ENDPOINT_URL_S3);
  const accessKeyId = normalizeStorageEnvValue(process.env.AWS_ACCESS_KEY_ID);
  const secretAccessKey = normalizeStorageEnvValue(process.env.AWS_SECRET_ACCESS_KEY);
  if (!endpointValue) throw new Error("AWS_ENDPOINT_URL_S3 is not configured");
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("Neon Object Storage credentials are not configured");
  }

  let endpointUrl: URL;
  try {
    endpointUrl = new URL(endpointValue);
  } catch {
    throw new StorageConfigurationError("AWS_ENDPOINT_URL_S3 must be a valid HTTPS URL");
  }
  if (endpointUrl.protocol !== "https:" || !endpointUrl.hostname || endpointUrl.username || endpointUrl.password) {
    throw new StorageConfigurationError("AWS_ENDPOINT_URL_S3 must use HTTPS and contain a valid host");
  }

  return {
    endpoint: endpointUrl.toString().replace(/\/+$/, ""),
    accessKeyId,
    secretAccessKey,
    region: normalizeStorageEnvValue(process.env.AWS_REGION) ||
      normalizeStorageEnvValue(process.env.NEON_STORAGE_REGION) || "us-east-1",
  };
}

function objectUrl(bucket: StorageBucket, key: string) {
  const { endpoint } = getStorageConfig();
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  return `${endpoint}/${bucket}/${encodedKey}`;
}

async function requestObject(
  bucket: StorageBucket,
  key: string,
  method: "PUT" | "GET" | "DELETE",
  options: { body?: ArrayBuffer; contentType?: string } = {}
) {
  const config = getStorageConfig();
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: config.region,
    service: "s3",
  });
  const headers: Record<string, string> = {
    "x-amz-content-sha256": options.body
      ? await sha256Hex(new Uint8Array(options.body))
      : EMPTY_SHA256,
  };
  if (options.contentType) headers["content-type"] = options.contentType;
  // Pass URL + init to fetch instead of a signed Request. Next.js 16's patched
  // server fetch reconstructs Request inputs, which changes streamed bodies and
  // makes S3-compatible stores reject the otherwise valid signature with 501.
  let response: Response | undefined;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const signed = await client.sign(objectUrl(bucket, key), {
      method,
      headers,
      body: options.body,
    });
    try {
      response = await fetch(signed.url, {
        method: signed.method,
        headers: signed.headers,
        body: options.body,
      });
    } catch (error) {
      if (attempt === 1) throw error;
      continue;
    }
    if ((response.status < 500 && response.status !== 429) || attempt === 1) break;
  }
  if (!response) throw new Error(`Neon Object Storage ${method} failed without a response`);
  if (!response.ok) {
    throw new StorageRequestError(method, response.status, `Object storage ${method} returned HTTP ${response.status}`);
  }
  return response;
}

async function runBucketStorageCheck(bucket: StorageBucket) {
  const key = `diagnostic/${crypto.randomUUID()}.txt`;
  let putStatus: number | null = null;
  let getStatus: number | null = null;
  let deleteStatus: number | null = null;
  let errorCode: string | null = null;
  const content = new TextEncoder().encode("tapmenu storage diagnostic\n".padEnd(1024, "."));
  try {
    putStatus = (await requestObject(bucket, key, "PUT", {
      body: toArrayBuffer(content),
      contentType: "text/plain",
    })).status;
  } catch (error) {
    putStatus = error instanceof StorageRequestError ? error.status ?? null : null;
    errorCode = getStorageDiagnosticCode(error, "PUT");
  }
  try {
    const downloaded = await requestObject(bucket, key, "GET");
    getStatus = downloaded.status;
    const received = new Uint8Array(await downloaded.arrayBuffer());
    if (received.length !== content.length || received.some((byte, index) => byte !== content[index])) {
      errorCode = "STORAGE_GET_CONTENT_MISMATCH";
    }
  } catch (error) {
    getStatus = error instanceof StorageRequestError ? error.status ?? null : null;
    errorCode ??= getStorageDiagnosticCode(error, "GET");
  }
  try {
    deleteStatus = (await requestObject(bucket, key, "DELETE")).status;
  } catch (error) {
    deleteStatus = error instanceof StorageRequestError ? error.status ?? null : null;
    errorCode ??= getStorageDiagnosticCode(error, "DELETE");
  }
  return { putStatus, getStatus, deleteStatus, errorCode };
}

/** Developer-only probes of both private menu uploads and public restaurant assets. */
export async function runMenuStorageCheck() {
  const menuUploads = await runBucketStorageCheck("menu-uploads");
  const restaurantAssets = await runBucketStorageCheck("restaurant-assets");
  return {
    menuUploads,
    restaurantAssets,
    errorCode: menuUploads.errorCode ?? restaurantAssets.errorCode,
  };
}

async function presignedUrl(
  bucket: StorageBucket,
  key: string,
  method: "PUT" | "GET",
  expiresIn: number
) {
  const config = getStorageConfig();
  const url = new URL(objectUrl(bucket, key));
  url.searchParams.set("X-Amz-Expires", String(expiresIn));
  const signer = new AwsV4Signer({
    method,
    url: url.toString(),
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: config.region,
    service: "s3",
    signQuery: true,
  });
  const signed = await signer.sign();
  return signed.url.toString();
}

/** Upload an image to the public restaurant-assets bucket. */
export async function uploadRestaurantImage(
  key: string,
  file: Buffer | Blob,
  contentType = "image/jpeg"
) {
  const body = file instanceof Blob
    ? new Uint8Array(await file.arrayBuffer())
    : new Uint8Array(file);
  await requestObject("restaurant-assets", key, "PUT", { body: toArrayBuffer(body), contentType });
  return `${objectUrl("restaurant-assets", key)}`;
}

/** Upload a private menu file and return a one-hour presigned download URL. */
export async function uploadMenuFile(
  key: string,
  file: Buffer | Blob,
  contentType: string
) {
  const body = file instanceof Blob
    ? new Uint8Array(await file.arrayBuffer())
    : new Uint8Array(file);
  await requestObject("menu-uploads", key, "PUT", { body: toArrayBuffer(body), contentType });
  return getMenuFileUrl(key, 3600);
}

export async function deleteRestaurantImage(key: string) {
  await requestObject("restaurant-assets", key, "DELETE");
}

/** Remove a private menu object after extraction or when cleaning up a failed upload. */
export async function deleteMenuFile(key: string) {
  await requestObject("menu-uploads", key, "DELETE");
}

/** Download a private menu file from Neon Object Storage. */
export async function downloadMenuFile(key: string): Promise<Buffer> {
  const response = await requestObject("menu-uploads", key, "GET");
  return Buffer.from(await response.arrayBuffer());
}

/** Create the existing one-hour browser upload URL for restaurant assets. */
export async function getPresignedUploadUrl(
  key: string,
  _contentType = "image/jpeg"
) {
  return {
    method: "PUT" as const,
    url: await presignedUrl("restaurant-assets", key, "PUT", 3600),
  };
}

/** Create a presigned URL for a private menu upload preview/download. */
export function getMenuFileUrl(key: string, expiresIn = 3600) {
  return presignedUrl("menu-uploads", key, "GET", expiresIn);
}

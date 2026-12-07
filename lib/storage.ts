import { AwsClient, AwsV4Signer } from "aws4fetch";

type StorageBucket = "restaurant-assets" | "menu-uploads";

function getStorageConfig() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!endpoint) throw new Error("AWS_ENDPOINT_URL_S3 is not configured");
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("Neon Object Storage credentials are not configured");
  }

  return {
    endpoint: endpoint.replace(/\/$/, ""),
    accessKeyId,
    secretAccessKey,
    region: process.env.AWS_REGION || process.env.NEON_STORAGE_REGION || "us-east-1",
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
  options: { body?: BodyInit; contentType?: string } = {}
) {
  const config = getStorageConfig();
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: config.region,
    service: "s3",
  });
  const response = await client.fetch(objectUrl(bucket, key), {
    method,
    headers: options.contentType ? { "content-type": options.contentType } : undefined,
    body: options.body,
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`Neon Object Storage ${method} failed (${response.status}): ${detail}`);
  }
  return response;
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
  const body = file instanceof Blob ? file : new Uint8Array(file);
  await requestObject("restaurant-assets", key, "PUT", { body, contentType });
  return `${objectUrl("restaurant-assets", key)}`;
}

/** Upload a private menu file and return a one-hour presigned download URL. */
export async function uploadMenuFile(
  key: string,
  file: Buffer | Blob,
  contentType: string
) {
  const body = file instanceof Blob ? file : new Uint8Array(file);
  await requestObject("menu-uploads", key, "PUT", { body, contentType });
  return getMenuFileUrl(key, 3600);
}

export async function deleteRestaurantImage(key: string) {
  await requestObject("restaurant-assets", key, "DELETE");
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

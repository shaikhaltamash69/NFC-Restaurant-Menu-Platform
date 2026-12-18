const VERSION = "v1";

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function bytesToBase64Url(value: Uint8Array): string {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return base64ToBytes(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
}

async function getKey(): Promise<CryptoKey> {
  const secret = process.env.ORDER_KEYS_SECRET;
  if (!secret) throw new Error("ORDER_KEYS_SECRET is not configured");
  const raw = new Uint8Array(base64ToBytes(secret));
  if (raw.byteLength !== 32) throw new Error("ORDER_KEYS_SECRET must decode to exactly 32 bytes");
  return crypto.subtle.importKey("raw", raw.buffer as ArrayBuffer, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(plaintext: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv.buffer as ArrayBuffer }, await getKey(), new TextEncoder().encode(plaintext).buffer as ArrayBuffer);
  return `${VERSION}.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(encrypted))}`;
}

export async function decryptSecret(value: string): Promise<string> {
  const [version, ivText, encryptedText, ...extra] = value.split(".");
  if (version !== VERSION || !ivText || !encryptedText || extra.length) throw new Error("Unsupported encrypted secret format");
  const iv = new Uint8Array(base64UrlToBytes(ivText));
  const ciphertext = new Uint8Array(base64UrlToBytes(encryptedText));
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv.buffer as ArrayBuffer }, await getKey(), ciphertext.buffer as ArrayBuffer);
  return new TextDecoder().decode(decrypted);
}

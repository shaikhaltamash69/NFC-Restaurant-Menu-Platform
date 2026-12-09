import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { normalizeSecretValue } from "./normalize-secret.mjs";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const wranglerConfig = readFileSync(resolve(scriptDirectory, "../wrangler.jsonc"), "utf8");
const workerName = wranglerConfig.match(/^\s*"name"\s*:\s*"([^"]+)"/m)?.[1];
if (!workerName) throw new Error("Could not read the Worker name from wrangler.jsonc");

// Keep this allowlist aligned with secret-valued entries in .dev.vars.example.
// Public configuration (URL, region, model names, feature switches) stays in Wrangler vars.
const secretNames = [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "NEON_AUTH_BASE_URL",
  "NEON_AUTH_JWKS_URL",
  "NEON_AUTH_COOKIE_SECRET",
  "AWS_ENDPOINT_URL_S3",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "GEMINI_API_KEY",
  "GROQ_API_KEY",
  "ANTHROPIC_API_KEY",
  "OPENAI_API_KEY",
  "REVALIDATE_SECRET",
  "ANALYTICS_SALT",
];

const values = Object.fromEntries(secretNames
  .map((name) => [name, normalizeSecretValue(process.env[name])])
  .filter(([, value]) => value.length > 0));
const skipped = secretNames.filter((name) => !values[name]);

if (Object.keys(values).length > 0) {
  const result = spawnSync("npx", ["wrangler", "secret", "bulk", "--name", workerName], {
    input: JSON.stringify(values),
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  const redact = (output = "") => Object.values(values).reduce(
    (safe, value) => safe.split(value).join("[REDACTED]"),
    output,
  );
  if (result.stdout) process.stdout.write(redact(result.stdout));
  if (result.stderr) process.stderr.write(redact(result.stderr));
  if (result.error) throw new Error(`Could not run wrangler secret bulk: ${result.error.message}`);
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log(`Worker secret names configured: ${Object.keys(values).join(", ") || "none"}`);
console.log(`Worker secret names skipped because GitHub secrets were empty: ${skipped.join(", ") || "none"}`);

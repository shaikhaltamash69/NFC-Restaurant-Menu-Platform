import { spawnSync } from "node:child_process";
import { normalizeSecretValue } from "./normalize-secret.mjs";

const secretNames = [
  "DATABASE_URL", "DATABASE_URL_UNPOOLED", "NEON_AUTH_BASE_URL",
  "NEON_AUTH_COOKIE_SECRET", "AWS_ENDPOINT_URL_S3", "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY", "ORDER_KEYS_SECRET", "ORDER_SWEEP_SECRET",
  "REVALIDATE_SECRET", "ANALYTICS_SALT", "GEMINI_API_KEY", "GROQ_API_KEY",
  "ANTHROPIC_API_KEY", "OPENAI_API_KEY",
];
const requiredNames = new Set(secretNames.slice(0, 11));
const values = Object.fromEntries(secretNames
  .map((name) => [name, normalizeSecretValue(process.env[name])])
  .filter(([, value]) => value.length > 0));
const missing = [...requiredNames].filter((name) => !values[name]);
if (missing.length) throw new Error(`Missing required staging Worker secrets: ${missing.join(", ")}`);

const result = spawnSync("npx", ["wrangler", "secret", "bulk", "--name", "tapmenu-staging", "--env", "staging"], {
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
if (result.error) throw new Error(`Could not run Wrangler secret upload: ${result.error.message}`);
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(`Staging Worker secret names configured: ${Object.keys(values).join(", ")}`);

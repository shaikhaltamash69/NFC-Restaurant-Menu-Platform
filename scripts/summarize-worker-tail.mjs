import { readFileSync, appendFileSync } from "node:fs";

const [tailPath, summaryPath, errorPath] = process.argv.slice(2);
const samples = new Map();
for (const line of readFileSync(tailPath, "utf8").split(/\r?\n/)) {
  if (!line.trim()) continue;
  let item;
  try { item = JSON.parse(line); } catch { continue; }

  const cpu = item.cpuTimeMs ?? item.cpuTime ?? item.event?.cpuTimeMs ?? item.event?.cpuTime;
  const request = item.event?.request ?? item.event?.request?.url ?? item.event?.url ?? item.request;
  const url = typeof request === "string" ? request : request?.url;
  if (typeof cpu !== "number" || typeof url !== "string") continue;

  let pathname;
  try { pathname = new URL(url).pathname; } catch { continue; }
  const route = pathname === "/r/bombay-spice-house" ? "/r/bombay-spice-house"
    : pathname === "/admin/menu" ? "/admin/menu"
      : ["/", "/admin", "/dev", "/api/track", "/api/health", "/login"].includes(pathname) ? pathname : null;
  if (!route) continue;
  const values = samples.get(route) ?? [];
  values.push(cpu);
  samples.set(route, values);
}

const lines = ["## Wrangler tail CPU samples", "CPU values are Cloudflare invocation CPU milliseconds; 8 requests were sent per route." ];
if (samples.size === 0) {
  let detail = "No CPU-bearing request events were returned by `wrangler tail`.";
  try {
    const error = readFileSync(errorPath, "utf8").trim().split(/\r?\n/).slice(-5).join(" ");
    if (error) detail += ` Tail status: ${error}`;
  } catch {}
  lines.push(detail, "Use Workers Observability to measure CPU if this token's tail output omits invocation metrics.");
} else {
  for (const [route, values] of samples) {
    values.sort((a, b) => a - b);
    const percentile = (p) => values[Math.min(values.length - 1, Math.ceil(p * values.length) - 1)];
    lines.push(`- ${route}: n=${values.length}, p50=${percentile(0.5)} ms, p99=${percentile(0.99)} ms`);
  }
}
appendFileSync(summaryPath, `${lines.join("\n")}\n\n`);

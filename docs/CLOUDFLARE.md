# Cloudflare Workers port

## Host and build status

Work on this port stays on `chore/cloudflare-workers`. Node.js 22 is pinned in `.nvmrc`, `package.json`, and the Codespaces devcontainer. The OpenNext Cloudflare adapter (1.20.20) supports this app's Next.js 16.5 build, but its build currently fails on this Windows host while creating a symlink:

```text
Error: EPERM: operation not permitted, symlink
...\.next\standalone\node_modules\@aws-sdk\client-s3
-> ...\.open-next\server-functions\default\.next\node_modules\@aws-sdk\client-s3-ecbef8e33fd0b8f0
```

OpenNext warns that it is not fully compatible with Windows and recommends WSL. Do not enable Windows developer-mode symlink hacks or replace symlinks with copies. The supported verification paths for this branch are:

- Push to `chore/cloudflare-workers` and inspect the **Cloudflare build** GitHub Actions workflow. It runs install, typecheck, tests, Next build, OpenNext build, and a Wrangler dry run, then records Worker upload/gzip sizes and the largest `.open-next` files in the Actions summary.
- Open the repository in Codespaces. The `.devcontainer` uses Node 22 and runs `npm ci` after creation. Run `npm run build:cf` there.
- For local Linux builds, use WSL2 and clone/build inside the Linux filesystem, not under `/mnt/c`.

The **Cloudflare build** workflow uses harmless placeholder environment values and does not need secrets. Its latest successful Linux run is commit `2dc5834` (run [#12](https://github.com/shaikhaltamash69/NFC-Restaurant-Menu-Platform/actions/runs/47813294853)); Wrangler measured **2,315.31 KiB gzip**, and the Node-only `ws` marker was absent from the Worker bundle. The build receives `NEXT_PUBLIC_APP_URL=https://tapmenu.myvyapaar.workers.dev` at build time. Database access during prerender is wrapped in error handling and degrades to demo/empty menu data when the placeholder DB is unreachable.

## Measured CPU

- Active deployment: median CPU time **19 ms** per invocation; 24-hour average **16 ms** (dashboard measurements supplied by the project owner).
- Per-route p99 is **TODO**. In Cloudflare, open **Workers & Pages → tapmenu → Metrics → CPU Time**, select the desired time range, then inspect the **p99** percentile and break down/filter by route. Record p99 for `/r/<slug>`, `/admin`, `/admin/menu`, `/dev`, and `/api/extract-menu`; sample cold and warm public-menu requests separately where possible.
- The Free-plan acceptance threshold remains p99 under 10 ms for public menu and admin routes. The current median and 24-hour average do not establish that threshold; do not mark GO until p99 is recorded.

## AI provider checks and extraction limits

- `/dev` **Run candidate matrix** sends one multimodal request per candidate and returns model ID, HTTP status, latency, and sanitized reason only. The deployed matrix showed `gemini-3.5-flash` at 2.9 s, `gemini-3.1-flash-lite` at 2.5 s, `gemini-3.5-flash-lite` at 9.3 s, and `gemini-flash-lite-latest` at 5.6 s (all 200); `gemini-3.8-flash` and `gemini-3.7-flash` returned 503, `gemini-3.6-flash` and `gemini-flash-latest` timed out at 25 s, and two retired candidates returned 404. These were single tiny-image samples.
- **Model List is not callable proof**: actual generation is the source of truth. The chosen chain is `gemini-3.5-flash` → `gemini-3.1-flash-lite` → `gemini-3.8-flash` → Groq. `GEMINI_FALLBACK_MODELS` is an ordered comma-separated value in Wrangler/workflows; the prior singular env name remains a compatibility fallback.
- The GET AI check also sends each configured Gemini model the actual JSON extraction prompt, tiny image, and shared generation config, reporting status/latency only. Google docs support `thinkingLevel: MINIMAL` on Gemini 3.5 Flash and 3.1 Flash-Lite; the extraction request omits deprecated sampling parameters. See [Gemini 3.5 Flash guide](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-3-5-flash) and [Gemini thinking guide](https://ai.google.dev/gemini-api/docs/thinking).
- Extraction uses Gemini 20-second per-attempt timeouts, one retry for 429/503 after 700 ms, Groq 30-second attempts, and a 55-second overall budget. Two consecutive Gemini 5xx/timeouts trigger a three-minute per-isolate cooldown; 404 triggers ten minutes. HTTP 400/401/403/404 are not retried. Attempt history includes status/outcome and elapsed milliseconds.
- Groq documents `reasoning_effort: "none"` for Qwen 3.8 27B and lists none as its default. The extraction path explicitly uses it while keeping JSON mode and Zod validation. **Run AI check** compares a default text request with an explicit-none JSON-mode request; this is a deployed latency sanity check, not an expected reasoning-mode speedup. Measurements remain pending. See [Groq reasoning](https://console.groq.com/docs/reasoning) and [Qwen 3.8 model](https://console.groq.com/docs/model/qwen/qwen3.8-27b).
- The digitization UI shows elapsed time and backup-model progress, with cancellation propagated to provider requests. A stored upload remains failed/retryable after cancellation.

## Adapter and caching

- `cacheComponents` is off because the adapter does not fully support it. Public menu reads use `unstable_cache` for one hour and keep the `menu-slug-<slug>` and `menu-<restaurantId>` tags. Server Actions use Next 16 `updateTag`; Route Handlers use `revalidateTag(tag, { expire: 0 })`.
- `open-next.config.ts` selects KV incremental cache, D1 tag cache, and the adapter's in-memory revalidation queue. KV is eventually consistent; the memory queue only deduplicates per isolate and is not durable background processing. This avoids R2 and Durable Objects.
- `wrangler.jsonc` sets `nodejs_compat`, `workers_dev: true`, and the `WORKER_SELF_REFERENCE` binding. It has no custom domain or routes. The free KV namespace `NEXT_INC_CACHE_KV` and D1 database `nfc-restaurant-menu-cache` have been created in the authenticated account and their IDs are configured. Do not rerun the create commands for this account. For a different account, create free resources with:

  ```powershell
  npx wrangler kv namespace create NEXT_INC_CACHE_KV
  npx wrangler d1 create nfc-restaurant-menu-cache
  ```

- `npm run build:cf` builds the Worker. `npm run preview:cf` builds and runs the local Wrangler preview. `npm run deploy:cf` deploys with the current config; only deploy after confirming Wrangler will use the `workers.dev` hostname. The reusable **Cloudflare deploy** workflow is invoked from the build workflow only on a push to `chore/cloudflare-workers` whose commit message contains `[deploy]`; pull requests cannot deploy. Deployment is serialized and workers.dev only.
- `.dev.vars.example` lists all variables in `.env.example`; copy it to `.dev.vars` for local Wrangler use. `.dev.vars` and variants are gitignored. Set remote secrets with `npx wrangler secret put NAME`; Wrangler prompts for values. Never put secret values in `wrangler.jsonc` or Git.

Before running the deploy workflow, add these GitHub Actions repository secrets:

- Required for deploy: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (`20cb4ea21873f1c0d6c7b99fabe70e7c`). The token needs Workers Scripts Edit, Workers KV Storage Edit, and D1 Edit.
- App runtime secrets: `DATABASE_URL` (pooled Neon URL), `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_COOKIE_SECRET`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `REVALIDATE_SECRET`, and `ANALYTICS_SALT`. Use the same Neon database that contains migrations 005, 006, and 007. Do not paste values in chat or commit them.

The deploy workflow builds on Ubuntu with Node 22, ensures the adapter's D1 `revalidations` table exists using an idempotent remote `CREATE TABLE IF NOT EXISTS`, deploys the Worker, then passes only non-empty app secrets from GitHub to `wrangler secret bulk` through stdin. Its summary lists configured and skipped secret **names**, never values. The upload script treats model names, `NEXT_PUBLIC_APP_URL`, `NEXTJS_ENV`, `REQUIRE_VERIFIED_EMAIL`, `NEON_BRANCH`, `NEON_BRANCH_ID`, and `AWS_REGION` as plain Wrangler variables. `NEXT_PUBLIC_APP_URL` is set to the workers.dev URL both at build time and in `wrangler.jsonc`; `NEXTJS_ENV=production`. The `AWS_ENDPOINT_URL_S3` blank var was removed because that name is reserved for the runtime secret.

After deployment, automated checks cover `/api/health` (200), `/r/bombay-spice-house` (200), `/login` (200), logged-out redirects on `/admin` and `/dev`, and `/api/track` (204). The workflow also samples requests through `wrangler tail` and reports CPU percentiles when the token returns CPU-bearing events; if it does not, use Workers Observability for per-route CPU. Login, invite signup, profile provisioning/pending behavior, admin access and edit-to-menu cache invalidation, image upload, menu extraction, theme toggle, and category scrolling require a browser and real user interaction. Neon Auth must trust the workers.dev origin.

## Completed and remaining verification

## workers.dev subdomain change checklist

The target address is `https://tapmenu.myvyapaar.workers.dev`; the Worker name remains `tapmenu`. The previous account subdomain is being retired. Keep its Neon Auth origin and Worker available until the new address is verified.

1. Add `https://tapmenu.myvyapaar.workers.dev` to Neon Auth → Configuration → Domains; leave existing origins in place.
2. In Cloudflare, change the account's workers.dev subdomain to `myvyapaar`. This is an account-level change and makes the previous account-subdomain URLs stop working.
3. Merge the reviewed feature PR using a merge commit whose commit message contains `[deploy]`. The master push workflow then builds and deploys Worker `tapmenu`; do not add `[deploy]` to any earlier commit.
4. Wait for the GitHub Actions run to pass. Check `/api/health`, `/r/<slug>`, login, invite signup, admin price edit/cache refresh, and logo upload at `https://tapmenu.myvyapaar.workers.dev`.
5. Once those checks pass, delete only the obsolete Worker script. Do not delete or recreate the KV namespace or D1 database; the new Worker uses the existing bindings.
6. Remove obsolete Neon Auth origins for the previous account subdomain and any interim test origins. Keep the new `myvyapaar` origin.
7. Update UptimeRobot to monitor the new `/api/health` URL.
8. Regenerate QR codes and program NFC tags with `https://tapmenu.myvyapaar.workers.dev/r/<slug>?src=nfc`.

This is a manual cutover checklist. The account subdomain change and merging/deployment have not been performed by this code change.

- The database driver is `@neondatabase/serverless`: Worker single queries use Neon's parameterized HTTP driver; interactive transactions and `connect()` use WebSocket clients. `BEGIN`/`COMMIT`/`ROLLBACK` stay on the same client. The app uses `aws4fetch` for Neon S3-compatible uploads, deletes, presigned URLs, and downloads in `restaurant-assets` and `menu-uploads`. The AWS SDK trio and `pdf-parse` are removed. PDFs are sent to Gemini as inline data.
- Node 22 typecheck, all 76 tests, OpenNext build, and Wrangler dry run passed in Linux CI for `2dc5834`; compressed Worker upload was 2,315.31 KiB. The Windows OpenNext build still encounters the documented `EPERM` symlink restriction and is not being worked around on this host.
- The menu upload path was exercised through the local Next.js runtime with a 4 MiB JPEG: PUT returned 200, GET returned all 4,194,304 bytes, and cleanup returned 204. Signed storage requests pass the URL and byte buffer directly to Next's patched fetch to avoid a 501 response.
- `/api/health` returned 200 and `/r/bombay-spice-house` returned real menu data on the local production server. A warmed menu kept the old Butter Chicken price after a temporary database edit, then showed the new price 372 ms after calling `/api/revalidate`; the original price was restored and revalidated. This verifies cached data and Route Handler tag invalidation. An authenticated admin edit through Server Action `updateTag` remains **PENDING**.

Remaining work after manually running the workers.dev deploy workflow:

1. Complete the login and invite signup, profile provisioning/pending flow, `/dev` and `/admin` access checks in a browser. Check Neon Auth trusted origin settings if auth rejects the workers.dev URL.
2. Verify admin edit propagation to `/r/<slug>`, image upload and menu extraction. Theme toggle and category scroll need visual browser checks.
3. Measure cold start and p50/p99 CPU for `/`, cold/warm `/r/<slug>`, `/admin`, `/admin/menu`, `/dev`, `/api/track`, `/api/health`, and login. The automated tail sample covers the route subset available while logged out.
4. Report GO only if compressed size is under about 2.8 MB and p99 CPU stays under about 10 ms for the public menu and admin pages. Otherwise report exact measurements and what Workers Paid would address. Keep Vercel deployable; any later DNS plan changes only the app record and rolls back by pointing it back.

Do not create paid resources or configure a production domain during this port.

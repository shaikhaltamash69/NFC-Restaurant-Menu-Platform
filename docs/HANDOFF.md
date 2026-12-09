# Cloudflare preview handoff

## workers.dev subdomain cutover (pending)

The new public URL is `https://tapmenu.myvyapaar.workers.dev`; the Worker name stays `tapmenu`. Before changing the Cloudflare account subdomain, add the new URL to Neon Auth → Configuration → Domains and leave the previous origins in place. Then change the account subdomain to `myvyapaar`, merge the reviewed PR using a merge commit containing `[deploy]`, and wait for the master Actions workflow to deploy. Verify `/api/health`, `/r/<slug>`, login, invite signup, admin edit-to-public-menu refresh, and logo upload. After those pass, delete only the old Worker (preserve the existing KV namespace and D1 database), remove obsolete Neon origins, update UptimeRobot, and regenerate QR/NFC links as `https://tapmenu.myvyapaar.workers.dev/r/<slug>?src=nfc`. This change only prepares code and documentation; no Cloudflare account setting was changed and no deployment was run.

## Menu extraction observability update (2026-12-08)

- Extraction results now return the successful provider, its successful attempt number, and a sanitized per-attempt outcome list. The UI shows the provider after success and attempt summaries for failed uploads. Provider diagnostics contain model IDs and controlled codes only (`http_503`, `timeout`, `schema_invalid`, etc.); response bodies and credentials are not logged or shown.
- The successful provider is written to the optional `menu_uploads.provider` column. Before that column exists, the app detects PostgreSQL undefined-column (`42703`) and saves the extraction using the existing columns. Failed upload history stores the concise attempt summary in the existing `error` field.
- Added [migration 008](../migrations/008_menu_upload_provider.sql) as an idempotent nullable text column addition. **It has been created but not run**; apply it manually when ready. No database migration was run by this change.
- Extracted JSON is normalized for the review table. Valid names/categories remain intact; a `null` price becomes `0` and receives the existing missing-price review flag.
- Groq's current docs list `qwen/qwen3.8-27b` as an active model with image and text input, vision, and JSON mode. The model ID was not changed. Sources: [Groq vision docs](https://console.groq.com/docs/vision), [Groq model list](https://console.groq.com/docs/models).
- Local typecheck/tests/build validate the code path, but a successful real provider response, logged-out/authenticated preview behavior, and Workers runtime logs have not been re-verified in this change. Re-run an extraction on the updated preview to confirm the provider line and failure summaries.

## Gemini candidate matrix and extraction latency (2026-12-08)

- The deployed candidate matrix returned: `gemini-3.5-flash` 200/2,900 ms; `gemini-3.1-flash-lite` 200/2,535 ms; `gemini-3.5-flash-lite` 200/9,274 ms; `gemini-flash-lite-latest` 200/5,641 ms; `gemini-3.8-flash` 503/1,318 ms; `gemini-3.7-flash` 503/3,452 ms; `gemini-3.6-flash` timeout/25,000 ms; and `gemini-flash-latest` timeout/25,000 ms. Two retired candidates returned 404 and were removed from defaults and diagnostics. These are one-shot tiny-image samples, not menu-extraction benchmarks.
- The selected chain is `GEMINI_MODEL=gemini-3.5-flash`, then `GEMINI_FALLBACK_MODELS=gemini-3.1-flash-lite,gemini-3.8-flash`, then Groq. The old singular `GEMINI_FALLBACK_MODEL` is still accepted as a compatibility fallback. These defaults are set in Wrangler, workflows, `.env.example`, and `.dev.vars.example`.
- `/dev` **Run candidate matrix** calls developer-only `POST /api/dev/ai-check`; each diagnostic candidate gets exactly one image-and-text request. **Run AI check** tests model listings and configured model access, then sends each configured Gemini model the real JSON extraction prompt and request configuration with a tiny image; it returns only status and latency for that config check. ListModels alone is not proof that a model is callable.
- Current Google docs confirm `thinkingLevel: MINIMAL` for Gemini 3.5 Flash and 3.1 Flash-Lite. The extraction request omits deprecated sampling parameters and keeps JSON mode/Zod validation. Source: [Gemini 3.5 Flash guide](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-3-5-flash), [Gemini thinking guide](https://ai.google.dev/gemini-api/docs/thinking).
- Gemini attempts have a 20-second timeout and retry HTTP 429/503 once after about 700 ms; two consecutive 5xx/timeouts cool a model down for three minutes, while a 404 cooldown is ten minutes per isolate. Groq attempts have a 30-second timeout; the total chain budget is 55 seconds. HTTP 400/401/403/404 are not retried, and each attempt reports HTTP status/outcome and latency.
- Qwen 3.8 27B officially supports `reasoning_effort: "none"`, vision and JSON mode; extraction uses this to reduce reasoning delay. The dashboard comparison has not yet been collected. Source: [Groq reasoning docs](https://console.groq.com/docs/reasoning), [Qwen 3.8 27B model docs](https://console.groq.com/docs/model/qwen/qwen3.8-27b).
- The digitization UI shows elapsed time, warns that extraction may take up to a minute, indicates backup-model attempts after 20 seconds, and offers Cancel. Cancellation signals propagate to provider fetches; uploads already saved to history are marked failed and remain retryable.
- Importing extracted rows with price `0`/`null` asks for explicit confirmation and imports as drafts. Publishing drafts with zero/null prices separately displays the count and requires confirmation; declining leaves them as drafts.
- CPU reported by owner for the active deployment: median **19 ms**, 24-hour average **16 ms**. Per-route p99 remains **TODO**; use Workers & Pages → Worker → Metrics → CPU Time → p99 as described in [CLOUDFLARE.md](CLOUDFLARE.md).

## Current state

- The original Cloudflare port branch was `chore/cloudflare-workers`; the current follow-up work is on `feat/half-full-pricing-profile-fixes`. Do not merge until the target URL and required preview checks have been reviewed.
- Latest successful preview deploy trigger at handoff start: `1a8f06c` (`chore: retry workers.dev preview deploy [deploy]`).
- Target preview: <https://tapmenu.myvyapaar.workers.dev>. The account-level workers.dev subdomain change is pending.
- Deploy trigger: push to `chore/cloudflare-workers` with `[deploy]` anywhere in the commit message. The deploy job also checks the exact branch and push event; pull requests cannot deploy. Deploys are serialized.
- Wrangler dry-run size: **2,315.30 KiB gzip** (about 2.26 MiB). Node-only `ws` is absent from the Worker bundle.
- Latest successful run: Cloudflare build **#18**, triggered by commit `1a8f06c`. Find it in the [Cloudflare build workflow](https://github.com/shaikhaltamash69/NFC-Restaurant-Menu-Platform/actions/workflows/cloudflare-build.yml).

## Current work: image uploads and menu polish

- Upload hardening was committed and pushed as `a439dbf` (`fix(upload): compress images and validate file signatures`). Browser image uploads are resized to at most 1600 px, encoded as WebP with JPEG fallback, and rejected above 3 MiB. The server checks JPEG/PNG/WebP/GIF magic bytes and MIME consistency, uses UUID object keys, and returns a safe user-facing failure message. `next.config.ts` allows 6 MiB server-action bodies.
- The browser upload path now returns storage keys. `resolveAssetUrl()` supports keys, older absolute URLs, and site-relative URLs; `.env.local` and GitHub deploy builds need `NEXT_PUBLIC_ASSET_BASE_URL` set to the same public object-storage endpoint as `AWS_ENDPOINT_URL_S3` (the build workflow maps the existing GitHub secret into this public build variable).
- Menu contact chips now use saved Google Maps links or a restaurant/address/city search URL, safe HTTP(S) social links, and digits-only WhatsApp links. The shared footer has the “Find us” contacts and opening hours. Auth layouts display a 44px “Back to home” target.
- Logo, cover, and dish image removal clears the database field, deletes the matching storage object, and revalidates the restaurant cache. Selecting the same local file repeatedly is enabled by resetting each file input after selection; upload pending and errors are surfaced in the admin forms.
- Unit suites cover image magic-byte/MIME validation, key extension mapping, contact URL building/visibility, and storage-key resolution. The build and tests do not exercise visual layout at 375px/1440px or real upload replacement cycles; those still require an authenticated browser session.
- The prior preview upload failure is undiagnosed: the supplied 501 `NotImplemented` response said a request header implied unsupported functionality, and another request ended with `UND_ERR_SOCKET`. No Cloudflare runtime log or tail event was provided to distinguish CPU (1102), body limit, or storage signing; do not infer a cause from those local errors.
- Social profile inputs now trim pasted whitespace, prepend HTTPS to schemeless values, and accept Instagram handles as `https://instagram.com/<handle>`; unsafe schemes remain rejected with field-level Zod errors. The menu contact chips/footer now include brand SVG marks.
- Wrangler Observability is enabled. Developer-only `POST /api/dev/storage-check` (also available as **Run storage check** on `/dev`) writes a random 1 KiB object to both `menu-uploads` and `restaurant-assets`, reads/verifies it, then deletes it. It returns per-bucket PUT/GET/DELETE status and code, plus storage environment metadata (presence, length, whitespace and quote flags only). It never returns env values, object keys, signed URLs, or storage response bodies.
- Upload and extraction failures keep a friendly message and display a diagnostic code plus a sanitized detail (`ErrorName: message`, capped at 120 message characters). Server logs include the sanitized error and at most three stack frames; URLs, signatures, common API keys, and credentials are redacted. Storage response bodies are not read or logged.
- Storage config normalization trims values, removes one matching quote pair, trims the endpoint's trailing slash, and requires an HTTPS URL. `scripts/push-worker-secrets.mjs` normalizes GitHub secret values before passing them to Wrangler and never prints values.
- After the next preview deploy, impersonate or sign in as a developer, open `/dev`, and click **Run storage check**. Report statuses and error codes only. No deployed storage probe has been run from this workstation.
- Manual verification still required: replace logo, cover and dish image three times each (same file and different files), then confirm deleted objects and cleared DB fields. College preview login previously failed `Invalid origin`, so this cannot be claimed as done here.

## What has been verified

- Linux CI on Node 22: typecheck, 76 tests, OpenNext build, Wrangler dry-run and `ws` exclusion check passed.
- The deploy job completed successfully on workers.dev.
- Preview smoke checks passed: `/api/health` 200, `/r/bombay-spice-house` 200, `/login` 200, logged-out `/admin` and `/dev` redirect to `/login`, `/api/track` 204. These checks verify response status and redirects, not authenticated behavior or menu contents.
- The deploy job created or verified the OpenNext D1 `revalidations` table with an idempotent remote `CREATE TABLE IF NOT EXISTS` before deployment.
- Neon Auth SDK source inspection found that the sign-in client uses the same-origin `/api/auth` path. Its server API handler forwards the incoming `Origin` header to Neon (falling back to `Referer`, then the request URL origin). No auth client code points at localhost in the Worker build.
- Installed `@neon/auth` configuration accepts `baseUrl` and cookie settings, but has no app-side `trustedOrigins` option. Neon Auth trusted domains are configured on the Neon branch. See [Neon trusted domains](https://neon.com/docs/auth/guides/configure-domains).
- SDK source sets auth cookies `Secure`, `HttpOnly`, and `SameSite=Lax` by default; this app does not set a cross-subdomain cookie domain. Actual preview `Set-Cookie` headers still need browser verification.

## Security: rotate exposed credentials

Values from `.env.local` were accidentally included in the assistant context on the college PC. Treat them as compromised. Before relying on the preview again, rotate the exposed database password, Neon Object Storage credential, Gemini and Groq API keys, Neon Auth cookie secret, `REVALIDATE_SECRET`, and `ANALYTICS_SALT`. Update `.env.local` and the matching GitHub Actions secrets; never copy old values into this file or chat. Re-run the deploy trigger after updating GitHub so the Worker receives the new runtime secrets. The old local stash itself remains intact on the college PC; its CSS changes were preserved separately on `backup/theme-css-stash` at commit `68bb0d0` and pushed. Do not merge that branch automatically.

## Known blocker: Neon Auth `Invalid origin`

Login on the preview was reported to fail with **`Invalid origin`** despite correct credentials. The installed SDK proxies the browser `Origin` to Neon; its Worker-facing app configuration cannot override the Neon allowlist. Neon documents that sign-in requests from origins missing from the branch's trusted-domain list fail with `INVALID_ORIGIN`.

On the home PC, open the Neon Console, select the production branch that backs this app, then go to **Auth → Configuration → Domains** and add exactly:

```text
https://tapmenu.myvyapaar.workers.dev
```

Use the scheme, with no trailing slash. Do not add a wildcard. Then retry sign-in. Alternatively, with Neon CLI linked to the correct project and branch:

```bash
neon neon-auth domain add https://tapmenu.myvyapaar.workers.dev
neon neon-auth domain list
```

This setting is service-side and branch-specific; no code/env change was made to weaken or bypass origin checking. If it still fails, inspect the browser Network entry for `POST /api/auth/sign-in/email`: record the status, response error code/message, and the exact `Origin` header (do not include cookies, request bodies, passwords, or secrets). The SDK's Next server context uses incoming `Origin` or `Referer`; it does not derive these from `x-forwarded-host`. The API proxy's fallback uses the incoming request URL origin. The browser check should confirm the Worker sees the workers.dev origin and that cookie attributes are present.

## GitHub Actions secrets and Cloudflare token

Names only; never place values in this document:

- Deploy credentials: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- App runtime: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_COOKIE_SECRET`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `REVALIDATE_SECRET`, `ANALYTICS_SALT`.
- Optional provider keys may be omitted if unused. The workflow skips empty app secrets and lists skipped names.
- `NEXT_PUBLIC_ASSET_BASE_URL` is a public build variable populated from `AWS_ENDPOINT_URL_S3`; it is not an access key or secret.
- Cloudflare token permissions used/requested: Workers Scripts Edit, Workers KV Edit, D1 Edit, Workers Tail Read, Account Settings Read, and User Details Read.

Use the same Neon production database that contains migrations `005`, `006`, and `007`. `DATABASE_URL` must be the pooled URL. Do not put secret values in `wrangler.jsonc`, commits, screenshots, issue reports, or chat. `.env.local` is ignored by Git.

## Setup on the home PC

1. Install/use Node 22 (`.nvmrc` pins `22`), clone the repo, and run `git switch chore/cloudflare-workers` followed by `npm ci`.
2. Use `npx wrangler login` if needed. Do not paste or commit credentials.
3. Read this handoff. For OpenNext Cloudflare builds, use Codespaces or WSL2/Linux; this Windows setup has hit the known symlink `EPERM` limitation. Do not enable Developer Mode hacks or replace symlinks with copies.
4. Verify `git status` is clean and the branch is `chore/cloudflare-workers`. The CSS stash is backed up on `backup/theme-css-stash`; inspect that branch and cherry-pick only if you want those theme changes.

## First checks at home

1. Rotate the exposed credentials above and update the local and GitHub copies.
2. Add the exact workers.dev origin to Neon Auth on the production branch as described above.
3. Push an empty commit with `[deploy]` after changing GitHub secrets, then confirm the deploy run succeeds.
4. In a browser, sign in and sign out. Inspect the sign-in request origin and cookie flags if it fails.
5. Test invite signup and the existing pending/signup gate; verify `/admin` and `/dev` access for the expected roles.
6. Warm `/r/bombay-spice-house`, change a menu price or toggle an item through the admin UI, and confirm the public menu updates within seconds. This is the outstanding admin-action cache proof for KV plus D1 tag invalidation.
7. Upload a restaurant logo and a menu image; extract a menu from an image. Record any Worker runtime error exactly, without copying secrets.
8. Check theme toggle, category scrolling, `/request-access`, login/logout, and `/api/track` 204.
9. In Cloudflare Workers **Observability/Metrics**, measure p50/p99 CPU by route, including `/`, cold/warm `/r/<slug>`, `/admin`, `/admin/menu`, `/dev`, `/api/track`, `/api/health`, and login, plus cold start. `wrangler tail` returned no CPU-bearing events in the deployment run.
10. Decide GO/NO-GO only after auth, the admin cache proof, uploads/extraction, and metrics are complete.

## GO/NO-GO

- Project acceptance targets: compressed Worker below **2.8 MiB** and p99 CPU below **10 ms** on the public menu and admin routes, with the browser checks above passing. Current compressed size meets the size target; CPU and feature checks remain pending, so this is not yet a final GO.
- Cloudflare's current platform documentation says the old compressed-size cap has been removed in favor of a 64 MiB uncompressed cap on both plans; keep the 2.8 MiB value as this project's budget/acceptance target. See [Worker limits](https://developers.cloudflare.com/workers/platform/limits/) and the [size-limit change](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/).
- Workers Paid starts at $5/month and raises the request CPU ceiling from Free's 10 ms to 30 seconds by default (configurable up to 5 minutes); it allows heavier requests to finish but does not make them use less CPU. Usage beyond included quotas can cost extra. See [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).
- Do not merge to `master` until the preview login, admin edit cache proof, uploads, invite signup, and GO criteria are resolved. Keep Vercel deployable for rollback.

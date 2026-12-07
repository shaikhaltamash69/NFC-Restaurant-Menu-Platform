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

The workflow uses harmless placeholder environment values and does not need secrets. At build time it sets `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_COOKIE_SECRET`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `NEXT_PUBLIC_APP_URL`, `REQUIRE_VERIFIED_EMAIL`, `ANALYTICS_SALT`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, and `NEXTJS_ENV`. Database access during prerender is wrapped in error handling and should degrade to demo/empty menu data when the placeholder DB is unreachable.

## Adapter and caching

- `cacheComponents` is off because the adapter does not fully support it. Public menu reads use `unstable_cache` for one hour and keep the `menu-slug-<slug>` and `menu-<restaurantId>` tags. Server Actions use Next 16 `updateTag`; Route Handlers use `revalidateTag(tag, { expire: 0 })`.
- `open-next.config.ts` selects KV incremental cache, D1 tag cache, and the adapter's in-memory revalidation queue. KV is eventually consistent; the memory queue only deduplicates per isolate and is not durable background processing. This avoids R2 and Durable Objects.
- `wrangler.jsonc` sets `nodejs_compat`, `workers_dev: true`, and the `WORKER_SELF_REFERENCE` binding. It has no custom domain or routes. The free KV namespace `NEXT_INC_CACHE_KV` and D1 database `nfc-restaurant-menu-cache` have been created in the authenticated account and their IDs are configured. Do not rerun the create commands for this account. For a different account, create free resources with:

  ```powershell
  npx wrangler kv namespace create NEXT_INC_CACHE_KV
  npx wrangler d1 create nfc-restaurant-menu-cache
  ```

- `npm run build:cf` builds the Worker. `npm run preview:cf` builds and runs the local Wrangler preview. `npm run deploy:cf` deploys with the current config; only deploy after confirming Wrangler will use the `workers.dev` hostname.
- `.dev.vars.example` lists all variables in `.env.example`; copy it to `.dev.vars` for local Wrangler use. `.dev.vars` and variants are gitignored. Set remote secrets with `npx wrangler secret put NAME`; Wrangler prompts for values. Never put secret values in `wrangler.jsonc` or Git.

Non-secret runtime variables in Wrangler `vars`: `NEXT_PUBLIC_APP_URL`, `REQUIRE_VERIFIED_EMAIL`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `NEON_BRANCH`, `NEON_BRANCH_ID`, `AWS_ENDPOINT_URL_S3`, and `AWS_REGION`. Add `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL` as vars for Neon Auth. Set `NEXTJS_ENV=production` on the remote Worker.

Use `wrangler secret put` for `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_COOKIE_SECRET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, provider API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`), `REVALIDATE_SECRET`, and `ANALYTICS_SALT`.

## Completed and remaining verification

- The database driver is `@neondatabase/serverless`, with pooled `DATABASE_URL`, Node-compatible Pool behavior, and per-query/per-transaction WebSocket clients on Workers. `BEGIN`/`COMMIT`/`ROLLBACK` remain on the same client. The app uses `aws4fetch` for Neon S3-compatible uploads, deletes, presigned URLs, and downloads in `restaurant-assets` and `menu-uploads`. The AWS SDK trio and `pdf-parse` are removed. PDFs are sent to Gemini as inline data.
- Node 22 typecheck, all 76 tests, ordinary Next build, OpenNext build, and Wrangler dry run passed in Linux CI for `0dcb743`; the compressed Worker upload was 2,381.67 KiB. The Windows OpenNext build still encounters the documented `EPERM` symlink restriction and is not being worked around on this host.
- The menu upload path was exercised through the local Next.js runtime with a 4 MiB JPEG: PUT returned 200, GET returned all 4,194,304 bytes, and cleanup returned 204. Signed storage requests pass the URL and byte buffer directly to Next's patched fetch to avoid a 501 response.
- `/api/health` returned 200 and `/r/bombay-spice-house` returned real menu data on the local production server. A warmed menu kept the old Butter Chicken price after a temporary database edit, then showed the new price 372 ms after calling `/api/revalidate`; the original price was restored and revalidated. This verifies cached data and Route Handler tag invalidation. An authenticated admin edit through Server Action `updateTag` remains **PENDING**.

Remaining work before a workers.dev preview:

1. Build and publish only to the `workers.dev` preview from Linux. Before publishing, set both the build-time and runtime `NEXT_PUBLIC_APP_URL` to the assigned workers.dev URL; do not use localhost, the Vercel URL, or a custom domain.
2. Verify `proxy.ts`/Neon Auth on Workers: session check, `/login` redirect, profile provisioning, sign-up gate, pending flow, invite signup, `/dev`, and `/admin` access.
3. Measure compressed Worker size (top contributors), cold start, and p50/p99 CPU for `/`, cold/warm `/r/<slug>`, `/admin`, `/admin/menu`, `/dev`, `/api/track`, `/api/health`, and login. Verify the menu, admin edit propagation, invite signup, image upload, theme toggle, category scroll, tracking 204, login/logout, and `/request-access`.
4. Report GO only if compressed size is under about 2.8 MB and p99 CPU stays under about 10 ms for the public menu and admin pages. Otherwise report exact measurements and what Workers Paid would address. Keep Vercel deployable; any later DNS plan changes only the app record and rolls back by pointing it back.

Do not create paid resources or configure a production domain during this port.

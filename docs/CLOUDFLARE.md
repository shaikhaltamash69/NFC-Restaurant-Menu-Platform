# Cloudflare Workers port: setup notes

## Progress and host requirement

The port is on branch `chore/cloudflare-workers`, based on the merged launch-hardening commit `88da6cc`. This branch is published to GitHub so it can be continued from another computer.

The current working host for this continuation is Windows 11 with Node.js 22.23.5 active through the extracted Node 22 distribution in PowerShell. Keep the installed Wrangler and esbuild versions; do not downgrade them to work around host or runtime incompatibilities.

The latest OpenNext Cloudflare adapter checked for this work is 1.20.20. Its release notes include Next.js 16.5 fixes, and its current docs support Next.js 16. The adapter has experimental support for Next.js 16 `proxy.ts` (Node middleware); this app's auth proxy still needs preview verification.

References:

- [OpenNext Cloudflare releases](https://github.com/opennextjs/opennextjs-cloudflare/releases)
- [OpenNext supported Next.js versions and features](https://opennext.js.org/cloudflare)
- [Wrangler system requirements](https://www.npmjs.com/package/wrangler)
- [esbuild release notes](https://github.com/evanw/esbuild/releases)

## Continue from Windows

Use Windows 11 (or Linux/WSL2 on a supported host) with Node.js 22. In PowerShell, from the repository:

```powershell
git fetch origin
git switch chore/cloudflare-workers
git pull
node --version
npm ci
npx wrangler login
npx wrangler whoami
```

`node --version` should report Node 22. Do not select a production domain or run `wrangler deploy` against one. The spike must deploy only to the `workers.dev` preview. If using WSL2, clone and build inside the Linux filesystem (for example under `~/src`), not a mounted Windows drive.

The Cloudflare dashboard's Git repository wizard is not needed for this CLI spike; the initial adapter build and preview use Wrangler from this branch. Keep Cloudflare credentials in Wrangler's login flow and application secrets in local `.dev.vars`/Worker secrets. Never commit those files or paste secret values into logs or chat.

## OpenNext findings

- OpenNext's latest adapter release is 1.20.20. It notes Next.js 16.5 cache-entry and server-action fixes. Node middleware / Next.js 16 `proxy.ts` support remains marked experimental.
- Cache Components are not fully supported by the adapter. `cacheComponents` is disabled and the public menu uses `unstable_cache` with the `menu-slug-<slug>` and `menu-<restaurantId>` tags for one hour. Server Actions use `updateTag` for immediate read-your-own-writes; Route Handlers use `revalidateTag(tag, { expire: 0 })`.
- OpenNext's current small-site ISR guidance uses R2 for the incremental cache, a Durable Objects queue, and D1 tag cache. R2 may require billing/payment setup. Do not create paid resources or bind the production domain without the owner's explicit decision. Evaluate a no-cost viable configuration and document any resource or billing requirement before proceeding.

## Current port status

The OpenNext Cloudflare adapter and Wrangler are declared in `package.json` and `package-lock.json`. Configuration and preview readiness are still being verified. `.dev.vars` and its variants are ignored by Git. No secrets are stored in the repository.

Step 1 typecheck, all 68 tests, and the production build pass on Node.js 22.23.5. The production smoke test returned 200 for `/r/bombay-spice-house`, `/login`, and `/request-access`. `/api/health` returned 503 and the server logged `EACCES` during Neon menu reads; the admin-edit cache proof is **PENDING** until Neon connectivity works.

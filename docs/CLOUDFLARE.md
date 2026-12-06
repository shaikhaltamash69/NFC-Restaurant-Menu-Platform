# Cloudflare Workers port: setup notes

## Progress and host requirement

The port is on branch `chore/cloudflare-workers`, based on the merged launch-hardening commit `88da6cc`. This branch is published to GitHub so it can be continued from another computer.

The current Codex host is macOS 11.7.10. The latest Wrangler release at the time of this setup is 4.171.0; Wrangler's published system requirements say macOS 13.5+, Windows 11, or a supported Linux distribution. Installing the latest tooling on this Mac failed because its esbuild binary requires macOS 12 or later (`dyld: Symbol not found: _SecTrustCopyCertificateChain`). No project dependencies were added by that failed install. Do not downgrade Wrangler or esbuild to work around this host limit; continue on a supported Windows 11/Linux host.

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
- Cache Components are not fully supported by the adapter. The app currently sets `cacheComponents: true` and uses `"use cache"` in `lib/menu-data.ts`; migrate to classic caching and verify on the preview before considering a deployment.
- OpenNext's current small-site ISR guidance uses R2 for the incremental cache, a Durable Objects queue, and D1 tag cache. R2 may require billing/payment setup. Do not create paid resources or bind the production domain without the owner's explicit decision. Evaluate a no-cost viable configuration and document any resource or billing requirement before proceeding.

## Current port status

No Cloudflare packages, configs, secrets, or deployments have been created yet. The local npm install was stopped after the OS compatibility failure; `package.json` and `package-lock.json` remain unchanged. Next step on a supported host is to install the current adapter/Wrangler and create the Cloudflare config, then make small, tested commits.

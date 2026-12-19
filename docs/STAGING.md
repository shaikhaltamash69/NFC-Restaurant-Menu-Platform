# TapMenu staging

Staging is an isolated Cloudflare Worker named `tapmenu-staging`. It uses the Neon `testing` branch, its own KV namespace and D1 cache, and the testing branch's Neon Object Storage buckets. The production `tapmenu` Worker and its production KV, D1 and database are not staging resources.

The deploy workflow runs only for a push to `feat/ordering` whose commit message contains `[staging]`. It does not run for pull requests, other branches, workflow dispatch, or ordinary commits. Before using the trigger, create the resources and GitHub configuration below, then replace the staging placeholders in `wrangler.jsonc`. The workflow fails before contacting Cloudflare while any required placeholder remains.

## Cloudflare resources

Create an independent KV namespace and D1 database in the Cloudflare account:

```sh
npx wrangler kv namespace create NEXT_INC_CACHE_KV
npx wrangler d1 create nfc-restaurant-menu-cache-staging
```

Copy the returned KV namespace ID and D1 database ID into the corresponding staging bindings under `env.staging` in `wrangler.jsonc`. Do not copy either ID from the top-level production bindings. The D1 database is only the Next.js tag cache; the restaurant and ordering data remain in Neon.

The first deployment creates the `revalidations` table in staging D1. It uses `CREATE TABLE IF NOT EXISTS`, so reruns are safe.

## Neon testing branch

In Neon, select the `testing` branch and create two branch-scoped Object Storage buckets:

- `restaurant-assets` — public reads for restaurant/menu images.
- `menu-uploads` — private uploads.

Create or copy S3-compatible credentials scoped to the testing branch and record its endpoint and region. Set the staging asset base URL in GitHub Actions variable `STAGING_ASSET_BASE_URL` to the public asset base URL for this testing storage. Replace `NEXT_PUBLIC_ASSET_BASE_URL` and `NEON_BRANCH_ID` placeholders in `wrangler.jsonc` with the public asset URL and the testing branch ID. Keep the endpoint and access credentials in GitHub secrets only.

The staging database secrets must use Neon connection strings from the `testing` branch. `STAGING_DATABASE_URL` should be pooled; `STAGING_DATABASE_URL_UNPOOLED` should be unpooled. The workflow compares their endpoint IDs, rejects mismatched URLs, and rejects the production endpoint. Set Actions variable `PROD_DB_ENDPOINT_ID` to the production endpoint ID (the `ep-...` ID without `-pooler`). The workflow never prints either connection string or derived endpoint.

## GitHub Actions configuration

Reuse the existing `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets. The token needs permission to deploy Workers and manage the staging KV/D1 resources. Create these additional repository or environment secrets, with values from the Neon `testing` branch and the staging application configuration:

```text
STAGING_DATABASE_URL
STAGING_DATABASE_URL_UNPOOLED
STAGING_NEON_AUTH_BASE_URL
STAGING_NEON_AUTH_COOKIE_SECRET
STAGING_AWS_ENDPOINT_URL_S3
STAGING_AWS_ACCESS_KEY_ID
STAGING_AWS_SECRET_ACCESS_KEY
STAGING_ORDER_KEYS_SECRET
STAGING_ORDER_SWEEP_SECRET
STAGING_REVALIDATE_SECRET
STAGING_ANALYTICS_SALT
```

Optional AI provider secrets may be added when needed:

```text
STAGING_GEMINI_API_KEY
STAGING_GROQ_API_KEY
STAGING_ANTHROPIC_API_KEY
STAGING_OPENAI_API_KEY
```

Create the Actions variable `STAGING_ASSET_BASE_URL` for the public testing-branch asset URL and `PROD_DB_ENDPOINT_ID` for the production endpoint guard. Generate distinct random values for the staging cookie secret, `STAGING_ORDER_KEYS_SECRET`, `STAGING_ORDER_SWEEP_SECRET`, `STAGING_REVALIDATE_SECRET`, and `STAGING_ANALYTICS_SALT`. Do not reuse production values. The order key secret must meet the format expected by `lib/orders/crypto.ts`; configure it in the application environment as well as Actions.

Add `https://tapmenu-staging.myvyapaar.workers.dev` as a trusted domain in the Better Auth project connected to the testing branch. Keep the testing branch auth URLs and cookie secret separate from production.

The workflow uploads the application secrets to the `tapmenu-staging` Worker after deployment and prints secret names only. Database endpoint guard and missing-secret failures report names and pass/fail status, never secret values.

## Razorpay test webhook

After staging has been deployed and the testing restaurant has its test credentials configured, register this webhook in the Razorpay test dashboard:

```text
https://tapmenu-staging.myvyapaar.workers.dev/api/webhooks/razorpay/d3efbc72-741b-4b13-8ffc-fefd298d7d37
```

Subscribe to the events documented in `docs/ORDERING.md` (currently `payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed`, and `refund.failed`). Create a webhook secret in Razorpay and save the same value to that restaurant's webhook credentials in staging. Keep this separate from the Razorpay key secret.

## Deploy and rollback

Once all placeholders, testing resources, secrets, variables and auth trusted domains are ready, push a commit to `feat/ordering` with `[staging]` in its commit message. The workflow typechecks, runs tests, builds for the staging environment, initializes only the staging D1 cache, deploys the staging Worker, uploads its secrets, then checks health and public routes.

To roll back, use the Cloudflare Workers dashboard to roll `tapmenu-staging` back to its previous healthy version. Do not roll back or edit the production `tapmenu` Worker as part of staging operations. A future commit without `[staging]` does not deploy.

## Local developer sign-in on testing

After enabling Better Auth for the Neon testing branch, set `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET` in the untracked root `.env.local`; add `http://localhost:3000` as a trusted domain. Start the local app, sign up/sign in once, then grant the resulting user the developer role using the existing role table and user ID. First inspect the schema rather than guessing table names:

```sql
SELECT table_schema, table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (table_name ILIKE '%user%' OR table_name ILIKE '%role%')
ORDER BY table_name, ordinal_position;
```

Use the testing branch only. Do not paste auth URLs, cookie secrets, database URLs, or SQL output containing personal data into chat or commit them.

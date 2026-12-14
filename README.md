# TapMenu — NFC Restaurant Menu Platform

TapMenu helps restaurants publish and manage mobile-friendly digital menus. Guests open a restaurant menu by tapping an NFC stand or scanning its QR code; restaurant teams update menu items, availability, and offers from a protected dashboard.

**Live app:** [tapmenu.myvyapaar.workers.dev](https://tapmenu.myvyapaar.workers.dev/)`r`n**Maintainer:** [Altamash Shaikh](https://github.com/shaikhaltamash69) · [1032230395@tcetmumbai.in](mailto:1032230395@tcetmumbai.in)

## What it does

- Public restaurant menus at `/r/<restaurant-slug>`, designed for mobile and fast repeat visits.
- NFC and QR links, including `?src=nfc` and `?src=qr` source tracking.
- Owner and staff dashboard for menu management, sold-out status, offers, and daily specials.
- Developer console for restaurant onboarding, access management, menu imports, and theme settings.
- AI-assisted extraction of menu content from images and PDFs, with a review step before importing.
- Indian restaurant details such as INR pricing, dietary labels, and English, Hindi, and Marathi support.
- Authentication and role checks backed by Neon Auth, with restaurant data in Neon Postgres.

## Application areas

| Area | Route | Access |
| --- | --- | --- |
| Public landing page | `/` | Anyone |
| Restaurant menu | `/r/<slug>` | Anyone |
| Sign in | `/login` | Anyone |
| Request access | `/request-access` | Anyone |
| Owner and staff tools | `/admin` | Signed-in restaurant users |
| Restaurant onboarding | `/dev` | Developer role |

## Technology

- Next.js 16 App Router, React 19, and TypeScript
- Tailwind CSS 4
- Neon Postgres, Neon Auth, Drizzle ORM, and Neon Object Storage (S3 compatible)
- Cloudflare Workers deployment through OpenNext and Wrangler
- Vitest and ESLint

## Run locally

### Requirements

- Node.js 22 (see `.nvmrc`)
- npm
- A Neon project for database and authentication features

Install packages and prepare local environment values:

```bash
npm ci
cp .env.example .env.local
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`. Fill the required values in `.env.local` using the variable reference below and `.env.example`.

Apply the database migrations and start the development server:

```bash
npx tsx scripts/migrate.ts
npm run dev
```

Open `http://localhost:3000`. To create the sample restaurant and menu, run:

```bash
npx tsx scripts/seed.ts
```

The seed creates `Bombay Spice House` at `/r/bombay-spice-house`.

## Configuration

The complete variable list and example values are maintained in [`.env.example`](.env.example). Core settings include:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Neon Postgres connection |
| `DATABASE_URL_UNPOOLED` | Direct connection used by migration tooling |
| `NEON_AUTH_BASE_URL` | Neon Auth endpoint |
| `NEON_AUTH_COOKIE_SECRET` | Secret used to sign auth cookies; provide a private value of at least 32 characters |
| `NEXT_PUBLIC_APP_URL` | Canonical public URL for the app |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` | Neon Object Storage credentials and region |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | Optional providers for AI menu extraction |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | Optional additional AI providers |
| `REVALIDATE_SECRET` | Optional secret for protected cache revalidation requests |

Do not commit `.env.local` or production credentials. Cloudflare deployment secrets are configured in the GitHub repository settings; the workflow checks for the required Cloudflare token and account ID.

### AI menu extraction

Menu extraction supports image and PDF uploads. Provider/model configuration is documented in [Menu Extraction](MENU_EXTRACTION.md) and the setup guides under [`docs/`](docs/). Configure the API key for the provider you want to use; extraction should be reviewed before menu data is imported.

## First developer account

New signups do not grant themselves the developer role. After signing up, a database administrator can promote the account in the Neon SQL editor:

```sql
UPDATE public.profiles
SET role = 'developer'
WHERE email = 'your-email@example.com';
```

Sign in again to access `/dev`.

## Database

Run migrations with:

```bash
npx tsx scripts/migrate.ts
```

SQL migration files are in [`migrations/`](migrations/). Optional sample data can be added with `npx tsx scripts/seed.ts`.

## Deploy to Cloudflare Workers

The project is configured for Cloudflare Workers using OpenNext. GitHub Actions runs the Cloudflare build workflow on pushes to `main` and `chore/cloudflare-workers`; a commit containing `[deploy]` on `main` also invokes the deployment workflow.

Set the required runtime and deployment secrets in GitHub Actions, including `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, Neon connection/auth values, and object storage credentials. Optional AI provider keys enable menu extraction in production. The workflow builds the Worker, deploys it to `workers.dev`, and checks key routes. Local deployment is available with:

```bash
npm run build:cf
npm run preview:cf
```

See [`wrangler.jsonc`](wrangler.jsonc) and [`.github/workflows/`](.github/workflows/) for the Worker and CI configuration.

## Useful commands

```bash
npm run dev          # Start Next.js development server
npm run lint         # Run ESLint
npm run typecheck    # Check TypeScript
npm test             # Run Vitest suite
npm run build:cf     # Build for Cloudflare Workers
npm run preview:cf   # Build and run local Worker preview
```

## Repository guide

- `app/` — App Router pages, route handlers, server actions, and layouts
- `components/` — Shared interface components
- `lib/` — Authentication, database, storage, menu, and application services
- `migrations/` — Database schema and row-level security migrations
- `scripts/` — Migration, seeding, Cloudflare build, and deployment helpers
- `docs/` — Operational and provider setup notes

## Contributing

See [`CONTRIBUTORS.md`](CONTRIBUTORS.md) for contribution guidance. Please avoid including secrets, customer data, or production credentials in commits and issue reports.

## License

This repository is private and proprietary. All rights reserved.

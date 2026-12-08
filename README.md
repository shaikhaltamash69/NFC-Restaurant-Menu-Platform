# TapMenu — NFC Restaurant Menu Platform

> Created and maintained by [Altamash Shaikh](https://github.com/shaikhaltamash69)

Multi-tenant digital restaurant menu platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Neon (Postgres + Auth)**, and **Vercel**.

Designed for Indian restaurants (INR formatting, Veg/Non-Veg/Egg/Vegan badges, English + Hindi + Marathi support) with sub-second mobile menu loads from NFC standees and QR fallbacks.

## ✨ Key Features

- 🤖 **AI-Powered Menu Extraction**: Upload a menu photo/PDF → AI extracts categories, dishes, prices, and descriptions automatically ([Quick Start](QUICK_START_GEMINI.md))
- 📱 **NFC + QR Access**: Tap NFC standee or scan QR to view menu instantly
- ⚡ **Ultra-Fast Loading**: ISR + `use cache` + tag revalidation for sub-second loads
- 👨‍💼 **Multi-Tenant**: Unlimited restaurants, each with isolated data and staff
- 🎨 **Mobile-First**: Optimized for restaurant staff and customer mobile experience
- 🔒 **Role-Based Access**: Developer console → Owner dashboard → Public menu
- 🇮🇳 **Indian Restaurant Ready**: ₹ INR prices, diet badges, multilingual support

---

## Architecture

Single Next.js codebase split into three isolated route groups:

| Route Group | URLs | Access | Purpose |
| --- | --- | --- | --- |
| `(public)` | `/`, `/r/[slug]` | Public (no login) | Ultra-light cached customer menu with ISR + `use cache` + tag revalidation |
| `(admin)` | `/admin/*` | Authenticated `owner` / `staff` | Mobile-first owner dashboard: menu CRUD, 1-tap sold out, inline INR prices, offers, daily special, QR download |
| `(dev)` | `/dev/*` | Authenticated `developer` | Internal onboarding console: create restaurants, invite owners, AI menu photo/PDF extraction + split-view review, CSV import, impersonation, NFC slug management |

---

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon Postgres pooled connection string |
| `DATABASE_URL_UNPOOLED` | Yes | Neon Postgres direct connection (for migrations) |
| `NEON_AUTH_BASE_URL` | Yes | Neon Auth endpoint URL |
| `NEON_AUTH_COOKIE_SECRET` | Yes | 32+ character secret for session cookies (generate with `openssl rand -base64 32`) |
| `NEON_AUTH_JWKS_URL` | Auto | JWT verification URL (auto-injected by `neon deploy`) |
| `NEON_BRANCH` | Auto | Current branch name (auto-injected) |
| `NEON_BRANCH_ID` | Auto | Current branch ID (auto-injected) |
| `AWS_ENDPOINT_URL_S3` | Auto | Neon Object Storage endpoint (auto-injected) |
| `AWS_ACCESS_KEY_ID` | Auto | S3 access key (auto-injected) |
| `AWS_SECRET_ACCESS_KEY` | Auto | S3 secret key (auto-injected) |
| `AWS_REGION` | Auto | AWS region (auto-injected) |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical URL (e.g. `https://menu.yourdomain.in`) |
| `AI_PROVIDER` | Optional | Leave unset or `mock` for testing without API keys; set to `groq` to use free Groq vision model |
| `GEMINI_API_KEY` | Optional | Google Gemini API key - **FREE** with high limits ([Get key](https://aistudio.google.com/apikey)) |
| `GEMINI_MODEL` | Optional | Primary Gemini model (default: `gemini-3.8-flash`) |
| `GEMINI_FALLBACK_MODELS` | Optional | Comma-separated Gemini vision fallback models; leave empty until the deployed candidate matrix confirms choices |
| `GROQ_API_KEY` | Optional | Groq API key for `qwen/qwen3.8-27b` vision model - **FREE** ([Get key](https://console.groq.com/keys)) |
| `ANTHROPIC_API_KEY` | Optional | Anthropic Claude API key (paid, highest quality) |
| `OPENAI_API_KEY` | Optional | OpenAI GPT-4o API key (paid) |
| `REVALIDATE_SECRET` | Optional | Secret header (`x-revalidate-secret`) for external `/api/revalidate` webhooks |

**AI Menu Extraction** uses a fallback chain:
1. Try primary Gemini model (env `GEMINI_MODEL`, default `gemini-3.8-flash`)
2. Try configured `GEMINI_FALLBACK_MODELS` in order (legacy `GEMINI_FALLBACK_MODEL` is still read)
3. Try Groq `qwen/qwen3.8-27b` vision model when the Gemini primary/fallback fails (if `GROQ_API_KEY` is set)
4. Fall back to mock data in development (error in production)

**Recommended**: Use Groq for free, reliable extraction. Set `AI_PROVIDER=groq` and add your `GROQ_API_KEY`.

See `docs/QUICK_START_GROQ.md` and `docs/PROVIDER_STATUS.md` for details.

---

## Neon Setup (Database + Auth)

### 1. Install Neon CLI

```bash
npm i -g neon@latest
# or use npx neon@latest for all commands
```

### 2. Initialize Neon Project

```bash
neon init -y --org-id <your-org-id> --project-id <your-project-id> --branch production --services postgres
```

This creates `neon.ts` and installs dependencies.

### 3. Enable Neon Auth

Edit `neon.ts` to enable auth:

```typescript
export default defineConfig({
  auth: true,
  branch: (branch) => {
    if (branch.isDefault) return {};
    if (!branch.exists) return { ttl: "7d" };
    return {};
  },
});
```

### 4. Deploy and Pull Environment Variables

```bash
neon deploy
```

This provisions Neon Auth and writes `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, and `NEON_AUTH_JWKS_URL` to `.env.local`.

### 5. Add Cookie Secret

Generate and add to `.env.local`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# Copy output to .env.local as NEON_AUTH_COOKIE_SECRET
```

### 6. Run Database Migrations

```bash
npx tsx scripts/migrate.ts
```

This runs:
- `migrations/001_neon_schema.sql` — All tables, indexes, `updated_at` triggers
- `migrations/002_rls_policies.sql` — Row Level Security policies

### 7. Seed Demo Data

```bash
npx tsx scripts/seed.ts
```

This creates the demo restaurant `Bombay Spice House` (slug: `bombay-spice-house`) with full menu.

---

## Creating the First Developer Account

Self-signup cannot elevate a user to `developer` (enforced by RLS).

1. Sign up at `/login` with your email
2. In your database (via Neon Console SQL Editor or `psql`), promote your user:

```sql
UPDATE public.profiles
SET role = 'developer'
WHERE email = 'your@email.com';
```

3. Sign in again at `/login` to access `/dev`.

---

## Local Development & Verification

```bash
npm install
npm run dev
```

Open:
- Public demo menu: `http://localhost:3000/r/bombay-spice-house`
- Login: `http://localhost:3000/login`
- Admin dashboard: `http://localhost:3000/admin` (after sign-in)
- Developer console: `http://localhost:3000/dev` (after developer promotion)
- Developer console: `http://localhost:3000/dev`

Run tests, typecheck, lint, and production build:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

---

## Deploying to Vercel

1. Push the repository to GitHub/GitLab.
2. Import the project into Vercel and add all variables from `.env.example` in **Project Settings -> Environment Variables**.
3. Deploy. Every edit in `/admin` or `/dev` automatically triggers `updateTag`/`revalidateTag` + `revalidatePath` so `/r/[slug]` updates immediately on the next tap.

---

## NFC & QR URL Convention

- **NFC Card**: `https://<domain>/r/<slug>?src=nfc`
- **QR Standee Fallback**: `https://<domain>/r/<slug>?src=qr`

If a restaurant's slug is ever changed in `/dev/restaurants/[id]`, the previous slug is automatically saved to `slug_redirects` so existing NFC hardware never breaks.

---

## Contributing

We welcome contributions! Please see [CONTRIBUTORS.md](CONTRIBUTORS.md) for guidelines.

### Quick Start for Contributors

1. Fork the repository
2. Clone your fork
3. Create a feature branch: `git checkout -b feature/your-feature`
4. Make your changes
5. Test thoroughly: `npm test && npm run build`
6. Commit: `git commit -m "Add: your feature"`
7. Push and create a Pull Request

---

## Author

**Altamash Shaikh**
- GitHub: [@shaikhaltamash69](https://github.com/shaikhaltamash69)
- Email: altamashshaikh0069@gmail.com

---

## License

This project is private and proprietary. All rights reserved.

---

## Acknowledgments

- **Neon** - Lakebase Postgres platform with Auth and Object Storage
- **Next.js Team** - React framework
- **Better Auth** - Authentication foundation
- **Vercel** - Deployment platform

---

## Project Status

🚧 **In Development** - Migrated to Neon infrastructure with AI-powered menu extraction

Recent updates:
- ✅ 100% Supabase-free migration complete
- ✅ AI menu extraction with fallback chain (Gemini → Groq)
- ✅ Client-side image compression (4MB limit)
- ✅ PDF text extraction for faster processing
- ✅ File hash-based caching to avoid redundant API calls
- ✅ Build passing: 20 routes, 0 TypeScript errors

**Repository**: https://github.com/shaikhaltamash69/NFC-Restaurant-Menu-Platform

For detailed migration history, see `docs/` directory.

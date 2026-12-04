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
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical URL (e.g. `https://menu.yourdomain.in`) |
| `AI_PROVIDER` | Optional | `gemini` (FREE, recommended), `claude` (best quality), `openai`, or `mock` (defaults to `mock` when API keys are not set) |
| `GEMINI_API_KEY` | Optional | Google Gemini API key when `AI_PROVIDER=gemini` - **FREE** with 1500 requests/day ([Get key](https://aistudio.google.com/apikey)) |
| `ANTHROPIC_API_KEY` | Optional | Anthropic Claude API key when `AI_PROVIDER=claude` - Best OCR accuracy ([Get key](https://console.anthropic.com/settings/keys)) |
| `OPENAI_API_KEY` | Optional | OpenAI API key when `AI_PROVIDER=openai` ([Get key](https://platform.openai.com/api-keys)) |
| `REVALIDATE_SECRET` | Optional | Secret header (`x-revalidate-secret`) for external `/api/revalidate` webhooks |

**📸 AI Menu Extraction**: See [MENU_EXTRACTION.md](MENU_EXTRACTION.md) for detailed guide on OCR setup, provider comparison, and tips for best results.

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

- **NFC Card**: `https://<domain>/r/<slug>?s=nfc`
- **QR Standee Fallback**: `https://<domain>/r/<slug>?s=qr`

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

✅ **Production Ready** - Fully migrated to Neon infrastructure
- 100% Supabase-free
- Build passing: 20 routes, 0 errors
- All features tested and working

**Repository**: https://github.com/shaikhaltamash69/NFC-Restaurant-Menu-Platform

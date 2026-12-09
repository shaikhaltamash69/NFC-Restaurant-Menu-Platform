# TapMenu launch checklist

Use this checklist for the production deployment and the first restaurant onboarding.

## Before deployment

- [ ] Have a qualified person review the Privacy Policy and Terms of Service before launch. Keep both pages `noindex` until that review is complete and `SITE_CONFIG.legal.reviewed` is deliberately set to `true`.
- [ ] Apply database migrations in order in the Neon SQL editor: `005_pending_role_and_invites.sql`, `006_access_requests.sql`, and `007_menu_view_dedupe.sql`. The app does not run migrations automatically.
- [ ] Set the production environment variables from `.env.example`: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_COOKIE_SECRET`, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `NEXT_PUBLIC_APP_URL`, `REQUIRE_VERIFIED_EMAIL`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `REVALIDATE_SECRET`, and `ANALYTICS_SALT`. Only configure provider keys the deployment uses; `ANALYTICS_SALT` must be a long random secret and must remain stable between deploys.
- [ ] Set `NEXT_PUBLIC_APP_URL` to the final HTTPS domain and configure that domain in Neon Auth.
- [ ] Deploy a preview and verify sign-in, the developer console, owner menu management, and public menus before promoting it.
- [ ] Confirm `/api/health` responds with `200 {"ok":true}`. Configure UptimeRobot (or another monitor) to request `https://<domain>/api/health`; alert on non-2xx responses.
- [ ] Confirm browser responses include the security headers. CSP is report-only in this release; review browser reports before considering enforcement.
- [ ] Test the homepage embedded demo. Same-origin framing is intentionally allowed.

## Launch and restaurant checks

- [ ] Create an owner invitation in **Dev Console → Access**; open it in a private browser and finish signup.
- [ ] Confirm the new owner only sees the invited restaurant. Create a separate staff invitation and verify staff permissions.
- [ ] As the owner, update one item price, mark an item sold out and available again, create a special offer, and inspect the public menu.
- [ ] Test both customer links on a phone and laptop:
  - NFC: `https://<domain>/r/<slug>?src=nfc`
  - QR: `https://<domain>/r/<slug>?src=qr`
- [ ] Scan the printed QR code with iOS and Android cameras. Tap the NFC tag with an iPhone and Android phone. Verify the restaurant name, menu, prices, availability, images, and contact links.
- [ ] Check a small phone (375–390px), tablet, and desktop (1440px). Test both light and dark themes, category navigation, and reduced-motion preference.
- [ ] Submit `/request-access` in a private window and confirm the request appears in **Dev Console → Access** without creating a login account.

## Capacity and rollback

- [ ] Run a modest public-menu load check against a preview first, for example `npx autocannon -c 100 -d 30 https://<preview-domain>/r/<slug>?src=qr`. Check latency, errors, Neon compute utilization, and connection usage; do not load test production without an agreed window.
- [ ] Record the current Vercel deployment and Git commit before promoting.
- [ ] If a release breaks sign-in or menu access, promote the previous Vercel deployment. Keep the additive database migrations in place; do not roll back schema manually while the old app is serving traffic.
- [ ] After rollback, confirm `/api/health`, sign-in, `/r/<slug>`, and `/admin` work, then investigate using the deployment logs without copying secrets or customer data into tickets.

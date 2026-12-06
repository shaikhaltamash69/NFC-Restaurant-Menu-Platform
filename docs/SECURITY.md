# Security Configuration

## Content Security Policy (CSP)

TapMenu uses a strict Content Security Policy with specific allowances for the homepage hero iframe.

### Frame Ancestors

**Setting:** `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`

**Rationale:** The marketing homepage (`/`) embeds the demo menu (`/r/momo?embedded=true`) in an iframe to show a live preview. This requires allowing same-origin iframe embedding.

**Risk Mitigation:**
- Only same-origin iframes are allowed (no third-party embedding)
- Embedded mode disables analytics tracking and hides sensitive UI elements
- The `embedded=true` query parameter is explicitly checked server-side
- Iframe has `sandbox="allow-scripts allow-same-origin allow-popups"` attribute

### Full CSP Headers (to be implemented in Prompt G2)

```
Content-Security-Policy:
  default-src 'self';
  img-src 'self' data: blob: https://*.aws.neon.tech;
  script-src 'self' 'nonce-{random}';
  style-src 'self' 'unsafe-inline';
  connect-src 'self' {auth-provider-origin};
  frame-ancestors 'self';
  base-uri 'self';
  form-action 'self'

X-Frame-Options: SAMEORIGIN
Strict-Transport-Security: max-age=63072000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

**Note:** The theme toggle script in `app/layout.tsx` requires a nonce or hash in `script-src`. Calculate the hash or inject a nonce during the G2 implementation.

## Embedded Mode Security

When `?embedded=true` is present:
- Analytics tracking (`/api/track`) is disabled
- Header with share button is hidden
- Footer with branding link is hidden
- All links open in new tabs (`target="_blank" rel="noopener noreferrer"`)
- localStorage writes are disabled

This prevents embedded menus from tracking or exposing sensitive actions in the iframe context.

## Invite-only account access (G1)

TapMenu signup is invite-only. The auth proxy rejects `POST /api/auth/sign-up*` unless the request has the short-lived, HTTP-only `tm_invite` cookie and the submitted email matches an unexpired, unused invitation. The invite URL validator sets that cookie only after checking its SHA-256 token hash. Signup requests and invite-link validation use best-effort per-process rate limits. Invitations expire after 48 hours. `public.invites` has row-level security enabled with no client policies; the application connects using its server database credentials.

Profiles use four roles: `developer`, `owner`, `staff`, and `pending`. Existing roles are preserved. New accounts without a valid invitation receive `pending` and are sent to `/pending`; a valid invite assigns its owner/staff role and restaurant membership atomically on first protected access. Developers can manage invitations and approve or reject pending users in **Dev Console → Access**. Admin access requires an owner/staff role and at least one restaurant membership; the developer role is required for `/dev`.

### Public restaurant access requests (006)

People without an account can submit `/request-access`. The form stores a request in `public.access_requests`; it does not sign the person up or create a Neon Auth user. It validates and lowercases email, strips control characters, caps each field, uses a honeypot and a best-effort limit of three submissions per IP per hour, and updates an existing `new` request from the same email submitted in the last 24 hours. Request records are only queried in the developer console after `requireDevContext()` succeeds. No request PII is written to application logs.

In **Dev Console → Access**, review a request and either create a draft restaurant or select an existing restaurant. Approval creates an owner invitation with the same one-time SHA-256 hash and 48-hour expiry rules, and marks the request invited in one transaction. The raw signup URL is shown once so the developer can copy it or send it with WhatsApp/email. Re-sending revokes the previous unused invitation. Requests marked invited, rejected, or spam should be purged after 90 days; the console includes a purge action.

The same console has **Accounts without access** for pending profiles and owner/staff profiles with no restaurant membership. Duplicate email and Neon Auth login-match hints help identify duplicate or orphaned profile rows. Assigning a restaurant changes only a pending role; existing owner/staff roles are retained. An unassigned profile may be deleted only when it is pending or has no matching Neon Auth login and has no memberships.

Before deploying this workflow, run [`migrations/006_access_requests.sql`](../migrations/006_access_requests.sql) manually in the Neon SQL editor, after migration 005 has been applied. This application does not run migrations automatically. Access-request submissions are retained while new and for up to 90 days after they are handled, then should be purged. Contact details are also included in the optional WhatsApp or email draft only after the developer chooses to open/send it.

The Magic Link control was removed from login because the configured Neon Auth endpoint returned HTTP 404 for `sign-in/magic-link`. The installed Neon client exposes a method for that endpoint, but this Neon Auth instance does not currently serve it. Email/password sign-in remains available.

### Invite an owner or staff member

1. Before deploying this application version, run [`migrations/005_pending_role_and_invites.sql`](../migrations/005_pending_role_and_invites.sql) manually in the Neon SQL editor. **Do not deploy before this migration is applied.** The application never runs it automatically.
2. Sign in with a developer account and open `/dev/access`.
3. Create an invite using the person's email, role, and restaurant, then copy the one-time URL and send it to them.
4. The invitee opens the link, creates an account with the read-only invited email, and lands in `/admin` for the invited restaurant.
5. Use the pending-user list to approve an uninvited account with a role and restaurant, or reject it.

Only the SHA-256 digest is stored in `public.invites`; the raw token is returned once so the inviter can share the link. Restaurant owners can create staff invitations scoped to their active restaurant; they cannot choose another restaurant or revoke invitations outside their own restaurant. An owner can have up to 10 open staff invitations for that restaurant. If an open link must be copied again, the owner can rotate it; the previous link stops working.

The installed Neon Auth SDK exposes `session.user.emailVerified`; its `createNeonAuth()` wrapper has no verification option. Enable **Sign-up with Email → Verify at Sign-up** in the Neon Console's **Settings → Better Auth** page, then set `REQUIRE_VERIFIED_EMAIL=true` in the app environment. With the flag enabled, unverified sessions cannot consume invitations or access `/admin` or `/dev`; they are sent to `/pending?verify=1`. The flag defaults to false until verification is configured. See [Neon's email verification guide](https://neon.com/docs/auth/guides/email-verification).

## Launch hardening status

The response headers currently include HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Frame-Options, and a Content-Security-Policy-Report-Only policy. The CSP allows same-origin framing because the homepage embeds its same-origin menu demo. It is intentionally report-only until the allowed external image, auth, storage, and analytics origins have been confirmed in a deployed browser. Do not switch it to enforcement without checking sign-in, uploads, and the embedded demo.

## Remaining Security Items

The following require a separate security review or deployment configuration:

- **G3:** Rate limiting and bot protection
- **G4:** Upload validation (magic bytes, EXIF stripping)
- **G5:** Timing-safe secret comparison, audit logs
- **G6:** Supply chain security (npm audit, Dependabot)
- **G7:** Threat model, key rotation, incident response

## Demo Restaurant

**Slug:** `momo`

The homepage iframe expects `/r/momo` to exist. If this restaurant is not seeded in the database, the iframe will show a 404. The embedded mode gracefully handles this by showing an empty state.

## References

- Next.js Security Headers: https://nextjs.org/docs/app/api-reference/next-config-js/headers
- OWASP CSP Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- Mozilla Observatory: https://observatory.mozilla.org/

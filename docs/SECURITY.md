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

## TODO: Remaining Security Items

The following will be implemented in **Prompt G (Security Hardening)**:

- **G1:** Signup lockdown (pending role, approval workflow)
- **G2:** Full security headers with CSP nonce/hash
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

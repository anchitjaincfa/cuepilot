# Security and Privacy

## MVP promise

CuePilot processes music locally. It does not upload, retain, or transmit audio bytes. It stores only safe demo metadata in the browser. Architecture and automated tests enforce this promise.

## Threat model

Protected assets include unreleased music, studio/routine metadata, rule provenance, and decisions. Primary threats are accidental upload, malicious file content, mobile memory exhaustion, XSS, stale or misleading decisions, and future cross-tenant access.

## Controls

### File handling

- 60 MB hard limit before decode.
- Header/magic-byte validation; extension/MIME are untrusted hints.
- No executable parsing, transcoding, or server upload.
- Bounded cancellable decode and prompt buffer release.
- SHA-256 worker with progress.
- Explainable unknown/failure for corrupt or unsupported inputs.

### Browser and deployment

Production uses a nonce-based Content Security Policy covering at least `default-src`, `script-src`, `style-src`, `img-src`, `font-src`, `connect-src`, `worker-src`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, and `form-action 'self'`.

Also set `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy`, and production HSTS. Sensitive data never appears in URLs, logs, analytics, or error reporting. Vercel Toolbar and analytics are disabled.

### Data minimization

Do not persist audio bytes. Persist only required demo metadata. Provide visible reset/delete. Avoid third-party scripts, fonts, trackers, and telemetry. Never send file names, fingerprints, or studio data outbound.

## Enforceable privacy tests

Browser tests instrument unexpected `fetch`, XHR, `sendBeacon`, WebSocket, form, and resource requests during inspection. Canary bytes must never appear in request bodies, URLs, headers, console, or unapproved storage. Deployed smoke tests verify headers and operation with third-party requests blocked.

## Rule integrity

Each result identifies source, effective date, rule-set and engine versions. Staleness includes engine and competition/timezone context. The UI calls CuePilot a validation aid, not a guarantee, and never guesses instead of returning unknown.

## Future production controls

Before real accounts/uploads: tenant-scoped authorization, secure authentication, encrypted object storage, signed URLs, malware scanning, retention/deletion, audit logs, rate limits, secret rotation, dependency scanning, incident response, and privacy/legal review for minors and music licensing.

## Release gates

No milestone merges with a blocking Claude finding, red CI, privacy-network failure, or known high-severity dependency issue. Production waits for CSP/security headers and desktop/mobile smoke tests.

# Security and Privacy

## Enforceable MVP promise

CuePilot processes supported music locally. It neither uploads nor persists audio bytes and exposes no product-data API. Automated production-mode tests enforce the promise.

## File controls

- MP3/WAV/M4A/FLAC allowlist from worker-side magic classification of at most 64 KB.
- 60 MB pre-inspection cap.
- Declared MIME/extension retained only as untrusted evidence; mismatches are visible to rules.
- Container parsing first; fallback decode limited to 128 MB projected PCM and 15 seconds.
- Cooperative parsing/hash cancellation and honest non-cancellable browser-decode behavior.
- Incremental SHA-256 in 4 MB worker chunks, verified against known and boundary vectors.
- No File, Blob, ArrayBuffer, sample, or object URL in persistence.

## Request and storage allowlists

Privacy tests run against a production build and attach at Playwright browser-context level, before page creation. They reject every request except explicit same-origin document and immutable Next.js asset paths needed to operate the page. No analytics, Vercel Toolbar, third-party font, beacon, WebSocket, data API, or unexpected same-origin path is allowed.

Tests instrument browser-context requests plus page `fetch`, XHR, `sendBeacon`, WebSocket, form submission, service workers, and console. Canary audio bytes, file names, fingerprints, and studio metadata must not occur in URL, headers, or bodies.

Storage tests enumerate cookies, local/session storage, Cache Storage, service workers, and every IndexedDB database/store/field. Only versioned CuePilot metadata keys and allowlisted domain fields may exist. Raw bytes and object URLs fail the suite. SHA-256 and byte length are permitted only in the defined `MusicVersion` record.

## CSP and headers

Per-request Vercel middleware generates a cryptographically random nonce and a complete CSP covering:

- `default-src 'self'`
- nonce-based `script-src` and `style-src`
- constrained `img-src` and `font-src`
- `connect-src 'self'` with no product-data endpoints
- `worker-src 'self' blob:` only if the production worker requires it
- `object-src 'none'`
- `base-uri 'none'`
- `frame-ancestors 'none'`
- `form-action 'self'`

Also set `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy`, and production HSTS. Tests assert the deployed header values and that required elements receive the request nonce. Vercel Toolbar and analytics remain disabled.

## Rule and reporting integrity

Every result exposes rule content hash, source/effective date, engine/inspector versions, evidence source, and exact decision semantics. Invented demo fixtures are labeled and cannot be mistaken for official competition rules.

Unknown never silently becomes pass. Staff may confirm only a rule marked `humanReviewable`; the result stays unknown and readiness stays incomplete. Only declared warnings may be resolved, and every resolution binds to the evidence fingerprint.

Stale runs cannot export. Non-ready exports are conspicuously marked `DRAFT — NOT READY`.

## Threat model

Protected assets are unreleased music, studio/routine metadata, provenance, and decisions. Threats include accidental upload, malicious/corrupt files, memory exhaustion, XSS, stale decisions, privacy regression, and future cross-tenant access.

## Release gates

No merge with red lint/types/tests/build, a high-severity audit finding, privacy/storage allowlist failure, blocking Claude finding, or missing `claude-review` status for the exact head SHA. Production also requires mobile/desktop smoke tests and verified headers.

Before real accounts or uploads, add tenant-scoped authorization, secure auth, encrypted storage, signed URLs, scanning, retention/deletion, audit logs, abuse controls, incident response, and privacy/legal review.

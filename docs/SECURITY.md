# Security and Privacy

## Enforceable promise

CuePilot processes supported music locally, does not persist audio bytes, and exposes no product-data API. Production-mode tests enforce this.

## File controls

Allow only MP3/WAV/M4A/FLAC detected by worker magic inspection. Reject above 60 MB. Classification reads at most 64 KB; MP3 logic safely validates/skips declared ID3v2 size. Duration parsing may use separately bounded seeks/box walks, including tail-`moov` M4A. Fallback decode requires known projection inputs, <=128 MB projected PCM, and 15 seconds. Incremental SHA-256 uses a lockfile-pinned `@noble/hashes` implementation in 4 MB chunks, with Web Crypto test oracle. No raw audio-bearing object enters storage.

## Request and storage allowlists

Playwright privacy tests attach at browser-context level before page creation. The request allowlist contains only:

- same-origin document/navigation
- immutable same-origin `/_next/static/**` assets
- the same-origin inspector worker script
- same-origin App Router RSC requests/prefetches, including `_rsc` query variants, limited to known application routes and GET/HEAD

No generic same-origin escape hatch exists. Product-data/API paths, analytics, Vercel Toolbar, third-party fonts, beacons, unexpected WebSockets, and unrecognized prefetches fail.

Tests also instrument page fetch/XHR/sendBeacon/WebSocket/forms/service workers/console. Canary bytes, names, fingerprints, and studio metadata must not appear in outbound URLs, headers, or bodies.

Storage tests enumerate cookies, local/session storage, Cache Storage, service workers, and every IndexedDB database/store/field. Only versioned CuePilot metadata/domain fields are allowed. Raw bytes, File/Blob/ArrayBuffer, samples, and object URLs fail. SHA-256/byte length are permitted only in `MusicVersion`.

## CSP and headers

Per-request middleware creates a cryptographically random nonce. Policy includes:

- `default-src 'self'`
- strict nonce-based `script-src` with no `unsafe-inline` or `unsafe-eval`
- nonce-based `style-src-elem`
- `style-src-attr 'unsafe-inline'` because the React UI uses style props
- constrained `img-src`, `font-src`, and `connect-src`
- `worker-src 'self' blob:` only if the production worker bundle requires blob
- `object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`

Allowing inline style attributes is a documented, narrow presentation-only tradeoff; scripts remain strict and user content never enters style values. A later CSS-class migration can remove it. Browser tests collect CSP violation events/console reports and require zero violations through all core flows.

Also set nosniff, strict-origin referrer policy, restrictive Permissions Policy, and production HSTS. Vercel Toolbar/analytics remain off.

## Integrity semantics

Unavailable duration is unknown. Human attestation on a declared `humanReviewable` unknown yields a visible, fingerprint-bound **resolved warn — staff-confirmed human review**, never pass. Stale/mismatched evidence is incomplete before old severity is considered. Time rules supply the earliest `validUntil` boundary.

Invented fixtures are labeled and cannot be mistaken for official rules. Stale evidence cannot export; fresh non-ready output is `DRAFT — NOT READY`.

## Release gates and limitations

No merge with failed checks, high-severity audit, privacy/storage/CSP violation, blocking Claude finding, or missing exact-SHA Claude approval. When GitHub account rules cannot enforce the status, the exact-SHA PR comment and manual checklist are a procedural gate. Approval is never committed after review.

This MVP does not prove official competition-rule accuracy. Real launch requires verified primary sources, monitored changes, tenant authorization, secure auth/storage, retention/deletion, abuse controls, incident response, and privacy/legal/licensing review.

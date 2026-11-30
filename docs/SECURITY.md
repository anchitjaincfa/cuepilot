# Security and Privacy

## Enforceable promise

CuePilot processes music locally, does not persist audio bytes, and exposes no product-data API. Production-mode tests enforce this.

## File and resource controls

Allow only MP3/WAV/M4A/FLAC; reject over 60 MB. Classification's 64 KB cap counts bytes actually read, while validated seeks cost zero until read. MP3 handling validates ID3v2 synchsafe size/footer, repeated leading tags, appended/trailing tags, and three consecutive frames. Duration may use separately bounded seeks/box walks.

A full MP3 frame walk shares streaming chunks with pinned `@noble/hashes` SHA-256 and yields exact duration; unsafe bitrate sampling is forbidden. Any fallback estimate stays uncertain. Web Crypto is the hash-test oracle.

Placeholder/sentinel duration fields never authorize pass: FLAC zero samples; WAV zero/sentinel/out-of-bounds data, RF64, or unsupported compression; and M4A zero/all-ones duration, zero timescale, ambiguous enabled tracks, or fragmentation are unavailable unless an explicit supported path proves duration. Chunk/box arithmetic is overflow-checked and bounded.

Decode projection uses upper duration bound, actual decode-context rate, channels, and four bytes/sample; cap 128 MB. Only one decode runs. An abandoned browser decode retains the slot until settled. The decode-only timer is 15 seconds.

## Request and storage allowlists

Browser-context tests allow only same-origin navigation, immutable `/_next/static/**`, enumerated known-route `_rsc`/RSC GET/HEAD prefetches, and the inspector worker. No generic same-origin escape hatch, product API, analytics, Toolbar, third-party font, unexpected WebSocket, or unrecognized prefetch.

Tests instrument fetch/XHR/beacon/WebSocket/forms/service workers/console. Storage tests enumerate cookies, web storage, Cache Storage, service workers, and IndexedDB schema/fields. Raw bytes and audio-bearing objects fail.

## CSP

Per-request nonce policy keeps `script-src` strict without unsafe-inline/eval, uses nonce-based `style-src-elem`, and permits `style-src-attr 'unsafe-inline'` solely for React style props. User content never becomes style values. It also constrains default/img/font/connect/worker and sets object none, base none, frame-ancestors none, and form-action self. Browser tests require zero CSP violations. Nosniff, strict referrer policy, restrictive Permissions Policy, HSTS, and disabled Vercel Toolbar/analytics are required.

## Integrity

- Exact validated container duration rounds up and has zero error; estimate bounds round outward.
- Browser-decoded duration is estimated. Error includes supported codec maximum delay/padding and one context-rate sample. The decoded interval must fit inside the prior estimate and wholly clear edges, else unknown.
- M4A uses validated enabled audio-track `mdhd` and only the documented edit-list subset. Unsupported edits decode only with a validated mdhd upper bound.
- Fingerprints are versioned SHA-256 digests of RFC 8785 canonical JSON. Runs/resolutions retain digest plus MusicVersion ID, not the raw tuple.
- Human attestation yields fingerprint-bound resolved warn, never pass.
- Missing/stale/mismatch is incomplete before severity. Fresh fail is blocked; fresh unknown/zero applicable incomplete; unresolved warn needs attention; remaining evidence-complete entry ready.
- Parent state uses `blocked > incomplete > needs_attention > ready` and exposes all counts.
- Invented fixtures are labeled. Stale evidence cannot export; fresh non-ready is `DRAFT — NOT READY`.

## Fixture security acceptance

CI includes the full acceptance matrix from PRODUCT.md and asserts every sentinel, malformed, ambiguous, fragmented, unsupported, or bound-violating fixture returns unknown/failure rather than pass. Valid exact fixtures compare to independently calculated durations; decode fixtures exercise error and prior-interval containment.

## Release gates

No merge with failed checks, high-severity audit, privacy/storage/CSP violation, blocking Claude finding, or missing exact-SHA review. If rules cannot enforce it, exact-SHA comment plus manual checklist is procedural. Approval is never followed by a review-artifact commit.

Production additionally requires verified competition sources, monitored changes, tenant/auth/storage controls, retention/deletion, incident response, and privacy/legal/licensing review.

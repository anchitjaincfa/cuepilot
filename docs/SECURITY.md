# Security and Privacy

## Enforceable promise

CuePilot processes music locally, does not persist audio bytes, and exposes no product-data API. Production-mode tests enforce this.

## File and resource controls

Allow only MP3/WAV/M4A/FLAC; reject over 60 MB. Classification's 64 KB cap counts bytes actually read, while validated seeks cost zero until read. MP3 handling validates ID3v2 synchsafe size/footer, repeated leading tags, appended/trailing tags, and three consecutive frames. Duration may use separately bounded seeks/box walks.

A full MP3 frame walk shares streaming chunks with pinned `@noble/hashes` SHA-256 and yields exact duration; unsafe bitrate sampling is forbidden. Any fallback estimate stays uncertain. Web Crypto is the hash-test oracle.

Placeholder or inconsistent fields never authorize pass. M4A additionally requires stts sample count equal to stsz and overflow-checked stsc plus stco/co64 ranges wholly inside File and mdat. Supported edit media ranges stay within mdhd duration. Fragmentation, truncation, count/offset mismatch, ambiguity, or unsupported edits are unknown. Clamping is parsing safety only.

Decode projection uses upper duration bound, actual decode-context rate, channels, and four bytes/sample; cap 128 MB. Only one decode runs. An abandoned browser decode retains the slot until settled. The decode-only timer is 15 seconds.

## Request and storage allowlists

Browser-context tests allow only same-origin navigation, immutable `/_next/static/**`, enumerated known-route `_rsc`/RSC GET/HEAD prefetches, and the inspector worker. No generic same-origin escape hatch, product API, analytics, Toolbar, third-party font, unexpected WebSocket, or unrecognized prefetch.

Tests instrument fetch/XHR/beacon/WebSocket/forms/service workers/console. Storage tests enumerate cookies, web storage, Cache Storage, service workers, and IndexedDB schema/fields. Raw bytes and audio-bearing objects fail.

## CSP

Per-request nonce policy keeps `script-src` strict without unsafe-inline/eval, uses nonce-based `style-src-elem`, and permits `style-src-attr 'unsafe-inline'` solely for React style props. User content never becomes style values. It also constrains default/img/font/connect/worker and sets object none, base none, frame-ancestors none, and form-action self. Browser tests require zero CSP violations. Nosniff, strict referrer policy, restrictive Permissions Policy, HSTS, and disabled Vercel Toolbar/analytics are required.

## Integrity

- Exact validated container duration rounds up and has zero error; estimate bounds round outward.
- Browser decode only raises the prior lower bound: `[lo,hi] -> [max(lo,decodedLo),hi]`. It never lowers hi or produces pass; fail-possible hi remains unknown unless lower bound proves fail.
- M4A uses cross-checked mdhd/stts/stsz/chunk mapping. Absent elst means no edit; a valid media_time=-1 entry is a supported empty edit; zero-entry elst is unsupported. Unsupported/out-of-range edits are unknown and never decoded.
- Fingerprints are versioned SHA-256 digests of RFC 8785 canonical JSON. Runs/resolutions retain digest plus MusicVersion ID, not the raw tuple.
- Human attestation yields fingerprint-bound resolved warn, never pass.
- Missing/stale/mismatch is incomplete before severity. Fresh fail is blocked; fresh unknown/zero applicable incomplete; unresolved warn needs attention; remaining evidence-complete entry ready.
- Parent state uses `blocked > incomplete > needs_attention > ready` and exposes all counts.
- Invented fixtures are labeled. Stale evidence cannot export; fresh non-ready is `DRAFT — NOT READY`.

## Fixture security acceptance

CI includes PRODUCT.md's full matrix, including stts/stsz mismatch, truncated/overflow/out-of-mdat chunk maps, valid empty-edit entry versus zero-entry elst, out-of-range edit spans, and truncated decode with warn-like lower bound but fail-possible hi. These remain unknown/fail-possible; decode never shrinks hi or produces pass.

## Release gates

No merge with failed checks, high-severity audit, privacy/storage/CSP violation, blocking Claude finding, or missing exact-SHA review. If rules cannot enforce it, exact-SHA comment plus manual checklist is procedural. Approval is never followed by a review-artifact commit.

Production additionally requires verified competition sources, monitored changes, tenant/auth/storage controls, retention/deletion, incident response, and privacy/legal/licensing review.

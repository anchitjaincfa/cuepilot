# Security and Privacy

## Enforceable promise

CuePilot processes music locally, does not persist audio bytes, and exposes no product-data API. Production-mode tests enforce this.

## File and resource controls

Allow only MP3/WAV/M4A/FLAC; reject over 60 MB. Classification's 64 KB cap counts bytes actually read, while validated seeks cost zero until read. MP3 handling validates ID3v2 synchsafe size/footer, repeated leading tags, appended/trailing tags, and three consecutive frames. Duration may use separately bounded seeks/box walks.

A full MP3 frame walk shares streaming chunks with pinned `@noble/hashes` SHA-256 and yields exact duration; unsafe bitrate sampling is forbidden. Any fallback estimate stays uncertain. Web Crypto is the hash-test oracle.

Placeholder or inconsistent fields never authorize pass.

- **FLAC:** exact duration requires `sampleRate>0`, `totalSamples>0`, and agreement with the validated last frame's start-sample plus block size.
- **WAV:** exact duration requires supported uncompressed format; nonzero channels/rate; byte-aligned bits; `blockAlign=channels*bits/8`; `byteRate=sampleRate*blockAlign`; aligned nonzero, non-sentinel data size wholly in bounds. RF64, compression, mismatch, or truncation is unknown without an independent supported fact.
- **M4A:** mdhd/stts/stsz, stsc/stco/co64, stsd reference, mdat containment, and edit bounds follow PRODUCT.md. All additions/multiplications use checked unsigned 64-bit or wider arithmetic. `mdat size=0` means to EOF only after valid header bounds; largesize is validated against header and File.
- Clamping is parsing safety only and never duration evidence.

Decode projection uses upper duration bound, actual decode-context rate, channels, and four bytes/sample; cap 128 MB. Only one decode runs. An abandoned browser decode retains the slot until settled. The decode-only timer is 15 seconds.

## Request and storage allowlists

Browser-context tests allow only same-origin navigation, immutable `/_next/static/**`, enumerated known-route `_rsc`/RSC GET/HEAD prefetches, and the inspector worker. No generic same-origin escape hatch, product API, analytics, Toolbar, third-party font, unexpected WebSocket, or unrecognized prefetch.

Tests instrument fetch/XHR/beacon/WebSocket/forms/service workers/console. Storage tests enumerate cookies, web storage, Cache Storage, service workers, and IndexedDB schema/fields. Raw bytes and audio-bearing objects fail.

## CSP

Per-request nonce policy keeps `script-src` strict without unsafe-inline/eval, uses nonce-based `style-src-elem`, and permits `style-src-attr 'unsafe-inline'` solely for React style props. User content never becomes style values. It also constrains default/img/font/connect/worker and sets object none, base none, frame-ancestors none, and form-action self. Browser tests require zero CSP violations. Nosniff, strict referrer policy, restrictive Permissions Policy, HSTS, and disabled Vercel Toolbar/analytics are required.

## Integrity

- Exact validated container duration rounds up and has zero error; estimate bounds round outward.
- Browser decode is disabled unless the detected codec/decoder profile has a tested finite maximum delay/padding bound. Unknown bound remains unknown with no decode. With a known bound, decode only raises lower bound: `[lo,hi] -> [max(lo,decodedLo),hi]`; it never lowers hi or produces pass.
- M4A uses cross-checked mdhd/stts/stsz/chunk mapping. Absent elst means no edit; a valid media_time=-1 entry is a supported empty edit; zero-entry elst is unsupported. Unsupported/out-of-range edits are unknown and never decoded.
- Fingerprints are versioned SHA-256 digests of RFC 8785 canonical JSON. Runs/resolutions retain digest plus MusicVersion ID, not the raw tuple.
- Human attestation yields fingerprint-bound resolved warn, never pass.
- Missing/stale/mismatch is incomplete before severity. Fresh fail is blocked; fresh unknown/zero applicable incomplete; unresolved warn needs attention; remaining evidence-complete entry ready.
- Parent state uses `blocked > incomplete > needs_attention > ready` and exposes all counts.
- Invented fixtures are labeled. Stale evidence cannot export; fresh non-ready is `DRAFT — NOT READY`.

## Fixture security acceptance

CI includes PRODUCT.md's full matrix: FLAC/WAV invariants; stts/stsz and expanded stsc totals; first_chunk/sample-description errors; stco/co64/mdat size-0/largesize bounds; leading-empty/trim/timescale/edit-range cases; and known/unknown decode delay bounds. Unknown codec bounds prohibit decode. Decode never shrinks hi or produces pass.

## Release gates

No merge with failed checks, high-severity audit, privacy/storage/CSP violation, blocking Claude finding, or missing exact-SHA review. If rules cannot enforce it, exact-SHA comment plus manual checklist is procedural. Approval is never followed by a review-artifact commit.

Production additionally requires verified competition sources, monitored changes, tenant/auth/storage controls, retention/deletion, incident response, and privacy/legal/licensing review.

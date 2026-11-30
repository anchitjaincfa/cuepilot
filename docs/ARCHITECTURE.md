# CuePilot Architecture

## Runtime and layers

CuePilot is a Next.js TypeScript application on the Vercel Node runtime with per-request rendering. Middleware creates a fresh CSP nonce for every document. It is not a static export. The MVP has no server product-data API, audio endpoint, or database.

Semantic React presentation calls application services for assignment, inspection, preflight, resolution, readiness, and export. The framework-free domain owns rules/results/readiness. Infrastructure supplies IndexedDB/in-memory repositories, workers, invented fixtures, and report adapters.

## Inspector and hash stream

1. Reject files over 60 MB.
2. Classify MP3/WAV/M4A/FLAC in a worker. The cumulative byte count of buffers actually returned to classification is capped at 64 KB. Repositioning consumes no budget, but every seek/read range is overflow-checked and validated within `File.size`.
3. MP3: parse synchsafe ID3v2 sizes and footer flag; skip bounded repeated leading tags; require three consecutive valid compatible frames. Full streaming frame walk shares the 4 MB chunk pass with SHA-256 and recognizes validated trailing/appended ID3v1/ID3v2/APE tags. Exact duration is the sum of per-frame sample counts over sample rate.
4. WAV: exact duration is `(dataSize/blockAlign)/sampleRate` only for supported uncompressed formats with nonzero channels/rate, byte-aligned bits, `blockAlign = channels*bitsPerSample/8`, `byteRate = sampleRate*blockAlign`, aligned data size, and a fully in-bounds data chunk. Zero/sentinel/out-of-bounds, RF64, compressed/unsupported, or header mismatch is unavailable.
5. FLAC: exact duration requires STREAMINFO `sampleRate > 0` and `totalSamples > 0`, plus a validated last frame whose start-sample + block-size equals total samples. Missing/mismatch is unknown.
6. M4A media tables: require mdhd/stts duration equality and stts count equal stsz. `stsc.first_chunk` starts 1, strictly increases within chunk count; sample_description_index references a supported stsd entry; expanded samples_per_chunk total equals stsz count. Map each sample size via stco/co64 using unsigned-64 overflow checks and require each range inside File and mdat. `mdat size=0` extends to EOF after a valid header; largesize must fit header and remaining File.
7. M4A presentation: no elst uses mdhd duration/timescale. With v0/v1 elst, require valid nonsentinel/nonzero mvhd timescale and rate (integer 1, fraction 0). Permit one leading media_time=-1 positive empty edit, then positive media edits. Each satisfies `media_time*mvhd_ts + segment_duration*mdhd_ts <= mdhd.duration*mvhd_ts`. Presentation duration is sum segment_duration/mvhd timescale, rounded up. Zero-entry/invalid edit is unknown with no decode.
8. Hash concurrently with lockfile-pinned `@noble/hashes` SHA-256 in 4 MB chunks.
9. Incomplete MP3 walk may emit only a bounded estimate.
10. Near-edge estimate may request one decode only with known upper bound/channels/context rate, <=128 MB projection, and a tested finite codec/decoder maximum delay-padding bound. Unknown bound means unknown/no decode.
11. Decode-only timer is 15 seconds; concurrency is one; an abandoned decode holds the slot until settled.

Validated container duration rounds up with error zero; estimate bounds round outward. Decode only supplies conservative lower bound `decodedLo` after codec padding/sample subtraction. Combine prior `[lo,hi]` as `[max(lo,decodedLo),hi]`; never shrink hi. Conflict is unknown. Re-evaluation may prove fail, or warn only when unchanged `hi<=L`; never pass. A fail-possible `hi>L` stays unknown unless lower bound exceeds L.

## Fixture acceptance

Required fixtures cover stts/stsz and implied stsc sample-total mismatches; first_chunk ordering/range; invalid sample-description index; truncated/overflow/out-of-mdat stco/co64; valid and invalid mdat size-0/largesize; no-elst mdhd timing; leading empty edit, trim, zero-entry, invalid rate, out-of-range edit, and differing mvhd/mdhd timescales. Decode fixtures include known and unknown codec delay/padding bounds and prove unknown bound prevents decode. Decode never shrinks hi or produces pass.

## Duration decision

PRODUCT.md's table is normative. Normalized interval crossing is `lo <= edge < hi`; unavailable is unknown.

## Resolutions and readiness

Human-reviewable unknown plus valid attestation derives **resolved warn — staff-confirmed human review**, retaining raw evidence. Normal warnings resolve only under rule policy. Every resolution is fingerprint-bound.

Entry readiness order is normative:

1. missing/stale/mismatched -> incomplete
2. fresh fail -> blocked
3. fresh unknown or zero applicable -> incomplete
4. fresh unresolved warn -> needs_attention
5. remaining evidence-complete entry -> ready

Parent readiness is the worst child by `blocked > incomplete > needs_attention > ready`, accompanied by per-state counts.

## Fingerprint and temporal validity

Construct a typed tuple of music SHA-256/bytes, inspector version, rule content hash, engine version, timezone, and declared inputs. Serialize with RFC 8785 JSON Canonicalization Scheme, prefix/include `fingerprintVersion`, then SHA-256. Runs/resolutions persist only version, digest, and `musicVersionId`; they never persist the source tuple. Tests cover key order, Unicode/number canonicalization, version changes, and known digest fixtures.

Time rules emit the next decision boundary. `validUntil` is their minimum; it is absent only when no evaluated time rule emits one.

## Persistence, export, and privacy

IndexedDB stores allowlisted domain/metadata fields, never raw audio-bearing objects. Stale/mismatched evidence cannot export. Fresh non-ready output is `DRAFT — NOT READY`.

Production privacy tests allow only enumerated same-origin navigation, immutable `/_next/static/**`, known-route App Router `_rsc`/RSC prefetch, and the worker script.

## CI and review

PR CI runs deterministic install, lint, typecheck, unit/integration/privacy/e2e tests, production build, and `npm audit --audit-level=high`. Claude approval targets the exact head as status or comment and is not committed. Accounts without enforceable required checks use a procedural checklist.

## Deployment and limitations

Vercel imports the private repo, renders per request, and disables Toolbar/analytics. Invented rules do not establish production accuracy; verified sources and legal/licensing review remain launch prerequisites.

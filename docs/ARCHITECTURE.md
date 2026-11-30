# CuePilot Architecture

## Runtime and layers

CuePilot is a Next.js TypeScript application on the Vercel Node runtime with per-request rendering. Middleware creates a fresh CSP nonce for every document. It is not a static export. The MVP has no server product-data API, audio endpoint, or database.

Semantic React presentation calls application services for assignment, inspection, preflight, resolution, readiness, and export. The framework-free domain owns rules/results/readiness. Infrastructure supplies IndexedDB/in-memory repositories, workers, invented fixtures, and report adapters.

## Inspector and hash stream

1. Reject files over 60 MB.
2. Classify MP3/WAV/M4A/FLAC in a worker. The cumulative byte count of buffers actually returned to classification is capped at 64 KB. Repositioning consumes no budget, but every seek/read range is overflow-checked and validated within `File.size`.
3. MP3: parse synchsafe ID3v2 sizes and footer flag; skip bounded repeated leading tags; require three consecutive valid compatible frames. Full streaming frame walk shares the 4 MB chunk pass with SHA-256 and recognizes validated trailing/appended ID3v1/ID3v2/APE tags. Exact duration is the sum of per-frame sample counts over sample rate.
4. WAV: validated RIFF `fmt ` and `data`.
5. FLAC: validated STREAMINFO.
6. M4A: bounded ISO-BMFF box walk, including tail-`moov` search. Select enabled audio track, calculate from audio `mdhd` duration/timescale, and apply supported v0/v1 rate-1 `elst` empty-edit/trim policy with correct movie/media timescales. Unsupported edit semantics are unknown.
7. Hash concurrently with lockfile-pinned `@noble/hashes` SHA-256, incremental 4 MB chunks, progress/cancellation. Web Crypto and known vectors are the oracle.
8. If a complete MP3 walk fails, only a conservatively bounded estimate may be emitted. Bounds include all unwalked regions/tags/padding/rate uncertainty; it never becomes exact.
9. A near-edge estimate may request one main-thread decode. It needs known `hiMs`, channels, and the actual `AudioContext.sampleRate`. Projected PCM is `ceil((hiMs/1000) * contextRate * channels * 4)`, capped at 128 MB.
10. The 15-second timer starts immediately before decode and covers decode only. Decode concurrency is one. An abandoned non-cancellable decode holds the slot; no retry starts until it settles and late output is discarded/released.

Exact rational duration converts with ceiling to integer ms. Estimated rational lower/upper bounds use floor/ceiling. Container/decoded exact evidence has error zero.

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

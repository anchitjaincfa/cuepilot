# CuePilot Architecture

## Runtime

CuePilot is a Next.js TypeScript application on the Vercel Node runtime with per-request App Router rendering. Middleware generates a fresh CSP nonce per document request and propagates it to the response and rendered document. This is not a static export. The MVP has no server product-data API, audio endpoint, or database.

```text
request -> Vercel middleware nonce -> per-request render
browser -> application -> deterministic engine -> immutable fixtures
                     \-> inspector/hash worker -> metadata repository
CI -> lint -> types -> tests -> audit -> build -> exact-SHA review gate
```

## Layers and model

Presentation uses semantic React components. Application services assign music, run checks, attest/resolve eligible findings, compute readiness, and export. The framework-free domain owns `Rule`, `MusicVersion`, `PreflightRun`, raw `CheckResult`, derived resolution state, and `ReadinessRollup`. Infrastructure provides IndexedDB/in-memory repositories, workers, fixture loading, and print/export.

Rule sets are immutable and include content hash, source/effective date, schema version, and timezone. Demo sources are explicitly invented and not official.

## Inspector pipeline

1. Reject above 60 MB.
2. Worker classifies MP3/WAV/M4A/FLAC using at most 64 KB. For MP3 it reads the ID3v2 header, validates the synchsafe declared size against file bounds, skips the declared tag, and requires consecutive valid audio frames.
3. Retain extension/MIME and magic separately; mismatch is rule evidence.
4. Duration parsing is a separate bounded random-access phase:
   - MP3 frames and Xing/VBRI; stable-CBR size/bitrate estimate with explicit payload/error accounting
   - WAV RIFF `fmt `/`data`
   - FLAC STREAMINFO
   - M4A ISO-BMFF timing boxes, with a bounded tail search and box walk for tail `moov`
5. Box walks cap bytes, boxes, nesting depth, seeks, and wall time; malformed sizes fail closed.
6. Container output is exact when authoritative. CBR estimate records `estimated + estimateErrorMs`.
7. Evaluate the estimate interval. Only a near-edge unknown proceeds to main-thread decode, and only when sample rate/channels permit projection, projected PCM is <=128 MB, and the remaining 15-second budget allows it. Unknown projection inputs mean no decode.
8. Successful fallback is `decoded`; failure/timeout/cancel remains unknown.
9. Hash in the worker with pinned `@noble/hashes`, 4 MB chunks, progress/cancellation.
10. Release buffers promptly.

Worker parsing/hash cancellation is cooperative. `decodeAudioData` may be non-cancellable; abort detaches the consumer, ignores/releases late output, and reports cancellation of CuePilot's attempt, not the platform decode.

Hash tests use Web Crypto as oracle plus published known vectors, empty/short input, exact 4 MB boundaries, multi-chunk, and large deterministic input. The dependency version is lockfile-pinned.

## Duration, resolution, and readiness

PRODUCT.md's duration table is normative. Interval-edge crossing is `d-e <= edge < d+e`; unavailable is unknown.

A human-reviewable raw unknown may receive a fingerprint-bound attestation and becomes the derived state **resolved warn — staff-confirmed human review**. Raw evidence is preserved; it never becomes pass. Other warnings resolve only under declared policy.

Readiness evaluates current evidence before severity. No music/run, mismatch, expiration, other staleness, zero applicable, or un-attested unknown is incomplete even if an old run had a fail. Only fresh failures are blocked. Ready permits pass plus fingerprint-valid resolved warnings/attestations.

## Fingerprint and temporal validity

Canonical fingerprint includes SHA-256, byte length, inspector version, rule content hash, engine version, timezone, and every declared input. Resolutions bind to it.

Each time-dependent rule emits its next decision boundary. Run `validUntil` is the earliest boundary across evaluated rules; it is absent only if none emits a boundary. Staleness is recomputed against current instant/timezone, not just on page load.

## Persistence and export

IndexedDB stores only schema-allowlisted metadata/domain fields; never File, Blob, ArrayBuffer, samples, or object URLs. Stale/mismatched runs cannot export. Fresh non-ready export is watermarked `DRAFT — NOT READY`; ready export is normal.

## CI and Claude gate

Every PR runs deterministic install, lint, typecheck, unit/integration/privacy/e2e tests, production build, and `npm audit --audit-level=high`.

Claude reviews the exact PR head SHA. Approval is an exact-SHA commit status when available, otherwise an exact-SHA PR comment checked procedurally. Any push invalidates approval. To avoid an infinite self-invalidating loop, the approval is not committed into the reviewed branch; the durable review record is the PR status/comment. Repositories/accounts without enforceable required checks use the documented manual merge checklist.

## Delivery and deployment

Agents write through remote GitHub APIs; GitHub-hosted runners verify. Vercel imports the private repo, renders per request, and disables Toolbar/analytics. Expected limitations: invented fixtures do not establish real competition accuracy; production needs verified sources, change monitoring, and legal/licensing review.

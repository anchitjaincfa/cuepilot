# CuePilot Architecture

## Runtime shape

CuePilot is a Next.js TypeScript application deployed to the Vercel Node runtime with per-request rendering. Middleware creates a fresh CSP nonce for every document request, places it on the request/response security policy, and the rendered document applies it to required scripts/styles.

This is not a static export. The MVP has no server-side product-data API, no audio endpoint, and no database. Product state and safe metadata remain in the browser.

```text
Vercel request -> middleware nonce -> per-request App Router render
Browser UI -> application services -> deterministic preflight engine -> versioned fixtures
                               \-> audio worker -> local metadata repository
GitHub Actions -> lint -> types -> tests -> audit -> build -> reviewed-SHA gate
```

## Layers and model

Presentation uses semantic React/App Router components. Application services assign music, run checks, record eligible resolutions, and calculate readiness. The framework-free domain contains `Studio`, `Season`, `Competition`, `RuleSet`, `Rule`, `Routine`, `Entry`, `MusicVersion`, `PreflightRun`, `CheckResult`, `Resolution`, and `ReadinessRollup`. Infrastructure provides IndexedDB/in-memory repositories, workers, fixture loading, and export/print.

Referenced rule sets are immutable and include content hash, source/effective date, schema version, and timezone context. Seeds are explicitly invented and are never presented as official rules.

## Inspector pipeline

1. Main thread rejects files above 60 MB.
2. A worker reads/classifies at most the first 64 KB. Allowlist: MP3, WAV, M4A, FLAC.
3. It retains declared extension/MIME and detected magic separately; mismatch becomes evidence for rules.
4. Format-specific parsers attempt duration:
   - MP3 frame headers plus Xing/VBRI where present
   - WAV RIFF `fmt ` and `data` chunks
   - M4A ISO-BMFF `mvhd`/`mdhd`
   - FLAC STREAMINFO
5. Reliable parser output is `durationSource: container`.
6. If needed, preflight estimates decoded PCM. Fallback is allowed only below 128 MB projected PCM and a 15-second wall-clock budget.
7. Successful fallback is `decoded`; bounded estimates record `estimated` and `estimateErrorMs`; otherwise source is `unavailable`.
8. SHA-256 runs incrementally in the worker in 4 MB chunks with progress/cancellation.
9. Buffers are released promptly.

Cancellation is cooperative for worker parsing/hashing. Because `decodeAudioData` may not be cancellable, abort detaches its consumer, labels the attempt cancelled, ignores a late result, and releases it; UI copy never claims the underlying browser decode stopped.

SHA correctness is tested with empty, short, NIST-known, 4 MB boundary, multi-chunk, and large synthetic vectors against Web Crypto/known digests.

## Duration and readiness

The exact duration table in PRODUCT.md is normative: `L = limit + tolerance`; equality at limit passes, equality at L warns, and above L fails. Estimated intervals crossing either boundary return unknown.

Rule result and readiness are separate. Readiness precedence is blocked, incomplete, needs_attention, ready. Unknown, stale, no run, no music, or zero applicable checks are incomplete. Ready requires fresh evidence, music, at least one applicable check, no failure/unknown, and no unresolved warning.

Eligible warning resolutions and human-review confirmations retain the original result and are fingerprint-bound. Any evidence change invalidates them.

## Fingerprint and temporal validity

Canonical serialization feeds a fingerprint containing:

- music SHA-256 and byte length
- inspector version
- rule content hash
- engine version
- competition timezone
- every declared rule input

Runs store `evaluatedAt` and `validUntil`. Staleness is evaluated using the competition timezone and current instant, not only on page load.

## Persistence and exports

IndexedDB stores only allowlisted metadata/schema fields and domain records; never File, Blob, ArrayBuffer, audio samples, or object URLs. In-memory fallback supports private mode/tests. Reset removes all demo records.

Stale runs cannot export. Fresh non-ready runs export only a clearly watermarked `DRAFT — NOT READY` document including blockers/incompleteness. Ready runs export the readiness checklist.

## CI and review gate

Every PR runs deterministic install, lint, typecheck, tests, production build, and `npm audit --audit-level=high`. Privacy tests use a production server.

`claude-review` is a required commit status posted only after Claude reviews the exact PR head SHA. The review records that SHA. Any later commit has no status and cannot merge until rereviewed. This avoids a review-file commit changing the reviewed SHA.

## Remote delivery and deployment

Agents write through GitHub APIs on isolated branches; verification runs on GitHub-hosted runners. No local checkout/build is created. Vercel imports the private repository, uses per-request rendering, and keeps Toolbar/analytics disabled.

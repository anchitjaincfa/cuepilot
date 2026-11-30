# CuePilot Product Plan

## Product thesis

CuePilot is a competition-music preflight and season-readiness workspace for dance studios. It helps staff match routines and music against competition rules and track evidence-backed readiness.

The wedge is narrow: prevent rejected or late music. CuePilot is a validation aid, never an acceptance guarantee. Every result states what was checked, what remains uncertain, and which versioned source supports it.

## Users and MVP journey

Studio directors see season risk; coordinators assign music, run checks, resolve eligible findings, and export; teachers provide correct versions and complete permitted human review.

1. Open a demo containing clearly labeled, wholly invented studios, competitions, routines, rules, and deadlines.
2. Review events, entries, readiness, and findings.
3. Select audio for local inspection; no audio bytes are uploaded or persisted.
4. Assign the version to entries and competitions.
5. Run deterministic checks against immutable fixtures.
6. Review state, evidence, provenance, and remediation.
7. Resolve eligible warnings or make an allowed human-review attestation.
8. Export normally only when ready. A fresh non-ready run may export only `DRAFT — NOT READY`; stale or mismatched evidence cannot export.

## MVP scope

Included: responsive coordinator experience; invented seeds; deterministic rules; MP3/WAV/M4A/FLAC allowlist; worker classification; container duration and bounded decode fallback; explicit uncertainty; browser-only metadata persistence; accessibility; GitHub Actions, Claude review, and Vercel deployment.

Excluded: server product-data/audio APIs, audio storage/distribution, portal automation, editing/transcoding, payments, scraping, production accounts, and production database storage.

## Rule contract

`appliesTo` is a closed union: audio file, routine, entry, or event. Raw results are `pass | warn | fail | unknown | not_applicable`. A missing/unavailable duration always yields `unknown`, never pass. Each finding contains rule content hash, rule-set and engine versions, source/effective date, evidence, measured/expected values, and explanation.

Extension/MIME versus magic mismatch is evidence metadata. A rule decides whether it is informational, warning, or failure.

### Duration decision table

All values are integer milliseconds. For `limitMs` and non-negative `toleranceMs`, define `L = limitMs + toleranceMs`. An exact value `d` has zero error. An estimate is the interval `[d - e, d + e]`, where `e = estimateErrorMs >= 0`. The interval crosses an edge exactly when `d - e <= edge < d + e`.

| Evidence | Condition | Raw result |
|---|---|---|
| Exact | `d <= limitMs` | pass |
| Exact | `limitMs < d <= L` | warn |
| Exact | `d > L` | fail |
| Estimate | `d + e <= limitMs` | pass |
| Estimate | `d - e > limitMs` and `d + e <= L` | warn |
| Estimate | `d - e > L` | fail |
| Estimate | crosses `limitMs` or `L` | unknown |
| Unavailable | no bounded evidence | unknown |

`durationSource` is `container | decoded | estimated | unavailable`. For MP3 with stable CBR frames but no authoritative duration metadata, estimate `d = audioPayloadBits / bitrate`. The error bound includes skipped ID3v2 bytes, trailing tags/padding, partial-frame rounding, and bitrate sampling uncertainty; if a safe bound cannot be computed, duration is unavailable.

Resolution order is: authoritative container parse; bounded estimate; if that estimate crosses an edge, bounded main-thread decode; otherwise use the table. Decode is never attempted when channel count or sample rate needed for PCM projection is unavailable. Estimated near-edge remains unknown when decode is ineligible, times out, is cancelled, or fails.

## Inspection limits

- MP3, WAV, M4A, FLAC only; reject above 60 MB before inspection.
- Worker classifies from at most 64 KB. MP3 sniffing parses the ID3v2 synchsafe declared size, validates bounds, skips that tag, then searches for consecutive valid frames.
- The 64 KB cap applies to classification, not duration parsing. Duration parsers use bounded random access/box walks; M4A may seek to a tail `moov` within explicit byte/box/depth limits.
- Fallback decode requires known projection inputs, projected PCM at most 128 MB, and a 15-second budget.
- Hash with pinned `@noble/hashes` SHA-256 in a worker, incremental 4 MB chunks, progress, and cooperative cancellation. Web Crypto is the oracle in known, boundary, and synthetic test vectors.
- `decodeAudioData` may not stop after abort; CuePilot detaches, ignores/releases the late result, and never claims the browser operation itself was cancelled.

## Human review and resolutions

A normal warning is resolvable only when the rule declares `resolutionPolicy: acknowledge | override_with_reason`.

For a raw `unknown`, only a rule declaring `humanReviewable: true` may accept staff attestation. The attestation creates a derived **resolved warn — staff-confirmed human review**, never pass. It visibly retains the raw unknown evidence and can permit ready status. All resolutions store actor, reason, timestamp, and fingerprint; a fingerprint change invalidates them.

## Readiness

`ReadinessRollup = blocked | incomplete | needs_attention | ready`. Freshness is evaluated before old severity:

1. **incomplete:** no music/run, fingerprint mismatch, stale/expired run, zero applicable checks, or un-attested applicable unknown. A stale/mismatched run is incomplete even if it once contained failures.
2. **blocked:** a fresh matching run has an applicable failure.
3. **needs_attention:** fresh evidence has no failure/unknown but has an unresolved warning.
4. **ready:** music and a fresh matching run exist; at least one check applies; all applicable results are pass, resolved eligible warn, or resolved-warn human attestation.

## Fingerprint and time

Fingerprint includes music SHA-256/byte length, inspector version, rule content hash, engine version, competition timezone, and declared inputs. Runs record `evaluatedAt`. Time-dependent rules emit their next decision boundary; `validUntil` is the earliest emitted boundary and is optional only when no evaluated rule emits one.

## Gates and source limitations

CI runs lint, types, tests, production build, and high-severity audit. Claude approves the exact PR head via commit status or an exact-SHA PR comment; no review-record commit is made after approval. If account branch rules cannot enforce the status, maintainers treat it as a documented procedural merge gate and verify it manually.

Demo fixtures are invented and intentionally prove mechanics, not real-world rule accuracy. Production rule ingestion, legal/licensing review, and human source verification are future work and documented limitations.

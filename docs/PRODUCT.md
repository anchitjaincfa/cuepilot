# CuePilot Product Plan

## Thesis and scope

CuePilot is a competition-music preflight and season-readiness workspace for dance studios. It helps staff match routines and music against competition rules and track evidence-backed readiness. It is a validation aid, never an acceptance guarantee.

The MVP includes a responsive coordinator workflow, wholly invented demo data, deterministic rules, local MP3/WAV/M4A/FLAC inspection, browser-only metadata persistence, accessibility, reports, CI, Claude review, and Vercel deployment. It excludes server product-data/audio APIs, audio storage, portal automation, editing, billing, scraping, production accounts, and production data storage.

## Journey

1. Open a demo whose studios, competitions, routines, rules, and dates are clearly labeled invented.
2. Select audio for local inspection; no audio bytes are uploaded or persisted.
3. Assign the inspected version to entries and competitions.
4. Run deterministic checks and inspect evidence/provenance.
5. Resolve only eligible warnings or make an allowed human-review attestation.
6. Export normally only when ready. A fresh non-ready run may export only `DRAFT — NOT READY`; stale/mismatched evidence cannot export.

## Rule and duration contract

`appliesTo` is a closed union: audio file, routine, entry, or event. Raw results are `pass | warn | fail | unknown | not_applicable`. Unavailable duration is unknown. Extension/MIME versus magic mismatch is evidence for rules, not an inspector verdict.

All comparisons use integer milliseconds. For maximum `limitMs` and non-negative `toleranceMs`, let `L = limitMs + toleranceMs`.

- Exact rational durations are conservatively rounded up to integer milliseconds.
- Container and successful decoded durations are exact and use `estimateErrorMs = 0`.
- Estimated raw lower bounds round down and raw upper bounds round up before comparison.
- Let the normalized estimated interval be `[lo, hi]`; it crosses an edge exactly when `lo <= edge < hi`.

| Evidence | Condition | Raw result |
|---|---|---|
| Exact `d` | `d <= limitMs` | pass |
| Exact `d` | `limitMs < d <= L` | warn |
| Exact `d` | `d > L` | fail |
| Estimate | `hi <= limitMs` | pass |
| Estimate | `lo > limitMs` and `hi <= L` | warn |
| Estimate | `lo > L` | fail |
| Estimate | crosses `limitMs` or `L` | unknown |
| Unavailable | no bounded evidence | unknown |

`durationSource = container | decoded | estimated | unavailable`.

### MP3 duration

The primary MP3 path performs a full validated frame walk while the same streaming worker pass computes SHA-256. Summing every valid frame's samples/sample-rate gives an exact rational container duration; this is not a bitrate sample estimate. A size/bitrate estimate is permitted only if the full walk cannot complete but enough bounded evidence remains. Its lower/upper error must cover all unwalked bytes, tags, padding, and bitrate uncertainty, so it remains explicitly uncertain and follows the estimate table.

### M4A duration

Select the enabled audio track and use its `mdhd.duration / mdhd.timescale`, not movie-header duration. If `elst` is absent, media duration is exact. Supported edit lists are v0/v1, rate 1, with validated empty edits and media-time trims; presentation duration is computed in the proper movie/media timescales. Unsupported rates, malformed/ambiguous multiple edits, or unsupported negative media times produce unknown and may use bounded decode.

## Inspection constraints

- Allow MP3/WAV/M4A/FLAC; reject above 60 MB.
- Classification may receive at most 64 KB of bytes actually read. A seek itself consumes no byte budget but its offset/length is validated against file size before a read.
- MP3 classification validates synchsafe ID3v2 sizes, footer flags, repeated leading tags, and tag bounds; it seeks past declared tags and requires at least three consecutive valid audio frames. The full walk recognizes validated trailing/appended ID3v1, ID3v2, and APE tags so they are not counted as audio.
- Classification budget is separate from bounded duration parsing. M4A parsing may seek to a tail `moov` under byte, box, depth, seek, and time limits.
- Incremental SHA-256 uses lockfile-pinned `@noble/hashes` in 4 MB worker chunks; Web Crypto is the test oracle.
- Near-edge estimate fallback decode is allowed only when duration upper bound, channel count, and the actual decode-context sample rate are known. Projected PCM is `ceil((hiMs / 1000) * decodeContext.sampleRate * channels * 4)` and must be <=128 MB.
- The 15-second budget applies to decode only, not classification, parsing, or hashing.
- Only one decode may be in flight. If abandoned because `decodeAudioData` cannot stop, no retry/new decode starts until it settles and its late output is released.

## Resolutions

A warning resolves only when its rule declares `acknowledge | override_with_reason`. A raw unknown can accept staff attestation only when `humanReviewable: true`; the derived state is visibly **resolved warn — staff-confirmed human review**, never pass. Resolutions bind to the evidence fingerprint.

## Entry readiness and parent rollup

Entry readiness is evaluated in this exact order:

1. Missing music/run, fingerprint mismatch, or time-invalid/stale run -> **incomplete**.
2. Fresh matching run with any applicable fail -> **blocked**.
3. Fresh matching run with zero applicable checks or any un-attested unknown -> **incomplete**.
4. Fresh matching run with unresolved warn -> **needs_attention**.
5. Otherwise, with at least one applicable check and only pass or fingerprint-valid resolved warnings/attestations -> **ready**.

A parent dashboard rollup selects the worst child state in the explicit order `blocked > incomplete > needs_attention > ready` and always shows counts for all four states so a single worst value does not hide workload.

## Fingerprint and time validity

The evidence fingerprint is a versioned SHA-256 digest over an RFC 8785 canonical-JSON tuple containing music SHA-256/byte length, inspector version, rule content hash, engine version, competition timezone, and declared inputs. Runs and resolutions store only `fingerprintVersion`, the digest, and `musicVersionId`, not the raw tuple.

Time-dependent rules emit their next boundary. `validUntil` is the earliest emitted boundary and is absent only when no evaluated rule emits one.

## Gates and limitations

CI runs lint, types, tests, build, and high-severity audit. Claude reviews the exact head via status or exact-SHA PR comment; approval is not committed afterward. If repository rules cannot enforce it, the gate is procedural and manually checked.

Invented fixtures prove mechanics, not real competition accuracy. Production requires verified primary sources, change monitoring, and privacy/legal/music-licensing review.

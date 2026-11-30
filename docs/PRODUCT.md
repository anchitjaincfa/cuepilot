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
- Only validated container durations are exact and use `estimateErrorMs = 0`. Browser-decoded duration is an estimate, never exact.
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

A non-fragmented file with exactly one deterministically selected enabled audio track uses that track's `mdhd.duration / mdhd.timescale`, not movie-header duration. `timescale = 0`, `duration = 0`, version-width all-ones duration, multiple enabled audio tracks without an explicit selection rule, or fragmentation via `mvex`/`moof` is unavailable unless a future inspector version explicitly supports the case.

If `elst` is absent, validated media duration is exact. Supported edit lists are v0/v1, rate 1, with validated empty edits and media-time trims; presentation duration is computed in proper movie/media timescales. Unsupported edit semantics may attempt decode only when validated `mdhd` evidence supplies a safe duration upper bound for PCM projection; without that bound the result is unknown.

## Inspection constraints

- Allow MP3/WAV/M4A/FLAC; reject above 60 MB.
- Duration placeholders are never exact. FLAC STREAMINFO `totalSamples = 0` is unavailable. WAV `data` size `0`, `0xFFFFFFFF`, beyond file bounds, RF64, or unsupported compressed formats without a validated duration fact are unavailable. All chunk arithmetic is overflow-checked and clamped to the enclosing chunk/file before use.
- Classification may receive at most 64 KB of bytes actually read. A seek itself consumes no byte budget but its offset/length is validated against file size before a read.
- MP3 classification validates synchsafe ID3v2 sizes, footer flags, repeated leading tags, and tag bounds; it seeks past declared tags and requires at least three consecutive valid audio frames. The full walk recognizes validated trailing/appended ID3v1, ID3v2, and APE tags so they are not counted as audio.
- Classification budget is separate from bounded duration parsing. M4A parsing may seek to a tail `moov` under byte, box, depth, seek, and time limits.
- Incremental SHA-256 uses lockfile-pinned `@noble/hashes` in 4 MB worker chunks; Web Crypto is the test oracle.
- Near-edge fallback decode is allowed only when a prior estimate provides `[lo, hi]`, channel count and actual decode-context rate are known, and projected PCM `ceil((hiMs / 1000) * decodeContext.sampleRate * channels * 4)` is <=128 MB.
- Decoded duration is still an estimate. Its outward-rounded error interval includes the supported codec's maximum decoder delay/padding plus one sample at the decode-context rate. If that bound is unknown, decoding cannot decide the rule. Accept decoded evidence only when its entire interval is contained within the prior `[lo, hi]`; otherwise return unknown. It yields pass/warn/fail only when the decoded interval wholly clears both relevant edges.
- The 15-second budget applies to decode only, not classification, parsing, or hashing.
- Only one decode may be in flight. If abandoned because `decodeAudioData` cannot stop, no retry/new decode starts until it settles and its late output is released.

## Fixture acceptance list

The implementation fixture matrix must include: valid MP3 CBR/VBR full walks; truncated/corrupt MP3 and ID3 variants; valid PCM WAV; WAV zero/sentinel/out-of-file data sizes, RF64, and compressed WAV; valid FLAC plus zero-total-samples FLAC; single-track non-fragmented M4A with no edit list; supported rate-1 edit lists; zero/all-ones mdhd duration, zero timescale, multiple enabled audio tracks, fragmented mvex/moof, tail moov, and unsupported edit lists; decoded estimates inside/outside prior bounds and on each duration edge.

Every accepted exact fixture has an independent expected duration. Every invalid/placeholder fixture expects unknown, never pass.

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

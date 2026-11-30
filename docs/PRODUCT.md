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

A non-fragmented file with one selected enabled audio track first validates media timing: `mdhd.timescale > 0`, non-sentinel duration, `mdhd.duration = Σ(stts.sample_count * sample_delta)`, and total stts sample count equals `stsz.sample_count`.

Sample tables must also prove layout. `stsc.first_chunk` starts at 1, strictly increases, and never exceeds the `stco`/`co64` chunk count; every `sample_description_index` is a valid supported `stsd` entry; expanding `samples_per_chunk` across all chunks implies exactly `stsz.sample_count`; and all offset-plus-size arithmetic is checked as unsigned 64-bit without wrap. Each mapped sample range lies inside File and an `mdat` payload. A 32-bit `mdat.size = 0` means box-to-EOF and is valid only when its header/payload bounds are valid; 64-bit `largesize` must be at least its header size and at most remaining File bytes.

With no `elst`, exact presentation duration is the validated `mdhd.duration/mdhd.timescale`. With `elst`, require version 0 or 1, `mvhd.timescale > 0` and non-sentinel, and every entry `media_rate_integer=1, media_rate_fraction=0`. At most one leading empty edit has `media_time=-1` and `segment_duration>0`. Every media edit has `media_time>=0`, `segment_duration>0`, and satisfies the overflow-safe cross-multiplied bound `media_time*mvhd_ts + segment_duration*mdhd_ts <= mdhd.duration*mvhd_ts`. Exact presentation duration is `Σ segment_duration / mvhd.timescale`, rounded up to integer milliseconds. A zero-entry box, invalid rate/range/timescale, later empty edit, or unsupported semantics is unknown and never decoded.

## Inspection constraints

- Allow MP3/WAV/M4A/FLAC; reject above 60 MB.
- Duration placeholders are never exact. FLAC requires `sampleRate > 0`, `totalSamples > 0`, and agreement between STREAMINFO total samples and the validated last frame's start-sample plus block size; mismatch/unreadable last frame is unknown.
- Exact WAV duration is `(dataSize / blockAlign) / sampleRate` only for supported uncompressed formats with nonzero channels/rate, byte-aligned bits, `blockAlign = channels * bitsPerSample / 8`, `byteRate = sampleRate * blockAlign`, and `dataSize % blockAlign = 0`. Data size `0`, `0xFFFFFFFF`, beyond file/container bounds, RF64, or unsupported compression without an independent validated fact is unavailable.
- Exact M4A media duration requires selected-track `mdhd.duration` to equal the overflow-checked sum of `stts.sample_count * sample_delta` in the same media timescale. Mismatch is unknown.
- Chunk/box sizes are overflow-checked and may be clamped only to keep parsing memory-safe. A clamped/truncated declared range is never exact-duration evidence.
- Classification may receive at most 64 KB of bytes actually read. A seek itself consumes no byte budget but its offset/length is validated against file size before a read.
- MP3 classification validates synchsafe ID3v2 sizes, footer flags, repeated leading tags, and tag bounds; it seeks past declared tags and requires at least three consecutive valid audio frames. The full walk recognizes validated trailing/appended ID3v1, ID3v2, and APE tags so they are not counted as audio.
- Classification budget is separate from bounded duration parsing. M4A parsing may seek to a tail `moov` under byte, box, depth, seek, and time limits.
- Incremental SHA-256 uses lockfile-pinned `@noble/hashes` in 4 MB worker chunks; Web Crypto is the test oracle.
- Near-edge fallback decode is allowed only when a prior estimate provides `[lo, hi]`, channel count and actual decode-context rate are known, the detected codec/decoder profile has a tested finite maximum delay/padding bound, and projected PCM `ceil((hiMs / 1000) * decodeContext.sampleRate * channels * 4)` is <=128 MB. Unknown delay/padding bound means unknown with no decode.
- Decode supplies only lower-bound evidence. From prior `[lo, hi]`, conservatively compute `decodedLo` after subtracting codec maximum delay/padding and one context-rate sample, rounded down. Combine as exactly `[max(lo, decodedLo), hi]`; never shrink `hi`. If `decodedLo > hi`, return unknown.
- Re-evaluate that combined interval. Decode may prove fail when the lower bound exceeds `L`, or warn only when unchanged `hi <= L` and the lower bound exceeds `limitMs`. It never produces pass. If `hi > L`, the result stays fail-possible/unknown unless the lower bound also exceeds L. Independent complete-decode proof is deferred.
- The 15-second budget applies to decode only, not classification, parsing, or hashing.
- Only one decode may be in flight. If abandoned because `decodeAudioData` cannot stop, no retry/new decode starts until it settles and its late output is released.

## Fixture acceptance list

The implementation fixture matrix must include: valid MP3 CBR/VBR full walks; truncated/corrupt MP3 and ID3 variants; valid PCM WAV plus blockAlign/byteRate/channel/rate/data-alignment mismatches, zero/sentinel/out-of-file sizes, RF64, and compressed WAV; valid FLAC plus zero sample rate, zero total samples, and STREAMINFO-versus-last-frame mismatch; single-track M4A with matching mdhd/stts/stsz and layout; stts/stsz mismatch; stsc first_chunk not 1/not increasing/out of chunk range; implied sample total mismatch; invalid sample_description_index; truncated/out-of-file/overflowing stco/co64; mdat size-0-to-EOF and invalid 64-bit largesize; no-elst mdhd duration; valid leading empty edit and trim; differing mvhd/mdhd timescales with valid conversion; cross-multiplied edit-bound violation; zero-entry elst; invalid rate; and out-of-range edits. Decode fixtures include known/unknown codec delay bounds and the prior fail-possible cases.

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

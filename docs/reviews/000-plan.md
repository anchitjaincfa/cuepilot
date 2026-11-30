# Claude Review 000: Product and Architecture Plan

## Scope

Independent review of CuePilot product, architecture, privacy, testing, and deployment planning.

## First verdict: CHANGES

Open applicability, missing unknown, ambiguous duration, unsafe Web Audio assumptions, unbounded decode, incomplete CSP, unenforced privacy, and delayed tests.

## Second verdict: APPROVE, with findings folded in

Completed CSP/privacy, duration evidence, staleness identity, worker hashing, and result precedence.

## Third verdict: CHANGES

Static versus nonce runtime, underspecified inspection/decode, ambiguous edges/readiness, incomplete fingerprint/time/review/privacy/export contracts.

## Fourth verdict: CHANGES

Remaining gaps in MP3/M4A inspection, interval semantics, human attestation, freshness ordering, procedural review enforcement, inline-style CSP, and RSC/worker privacy allowlists.

## Fifth verdict: CHANGES

Six medium findings remained:

1. MP3 CBR sampling could falsely appear bounded; a complete frame walk should provide exact duration and share the hash stream.
2. Integer-ms rounding, exact evidence error, M4A audio-track timing, and edit-list policy needed explicit definitions.
3. PCM projection used the wrong rate/bound assumptions and lacked single-flight behavior for abandoned browser decode.
4. Classification byte accounting, validated seeks, ID3 footer/repeated/appended tags, and the minimum valid-frame run were incomplete.
5. Fingerprinting did not specify a canonicalization standard/digest envelope or minimal persisted identity.
6. Entry readiness precedence and parent rollup/counts were not fully deterministic.

## Fifth revision disposition

- A full validated MP3 frame walk now shares the streaming hash pass and yields exact rational duration. Estimate is fallback-only and remains uncertain.
- Exact rational milliseconds round up; estimated bounds round outward; container/decoded evidence has zero error. M4A selects enabled audio `mdhd` timing and supports only documented rate-1 edit-list semantics.
- Decode projection uses `hiMs * actual context rate * channels * 4`, has a 128 MB cap, one slot, no retry while an abandoned decode runs, and a decode-only 15-second timer.
- Classification counts only bytes read; all seeks are size-validated. MP3 handles ID3v2 footer/repetition and validated appended/trailing tags, and requires three consecutive valid frames.
- The fingerprint is a versioned SHA-256 digest of an RFC 8785 canonical-JSON tuple. Runs/resolutions store only version, digest, and MusicVersion ID.
- Entry readiness order is missing/freshness -> fresh fail -> fresh unknown/zero-applicable -> warning -> ready. Parent state is worst by `blocked > incomplete > needs_attention > ready` and includes per-state counts.

## Sixth verdict: CHANGES

Two medium false-pass risks remained:

1. Placeholder/sentinel and unsupported FLAC, WAV, and M4A duration fields could be treated as exact; M4A selection, fragmentation, and edit fallback lacked safe prerequisites.
2. Browser-decoded duration was incorrectly called exact and could overrule contradictory prior bounds or ignore codec delay/padding.

## Sixth revision disposition

- FLAC zero total samples is unavailable. WAV zero/sentinel/out-of-file data sizes, RF64, and unsupported compression without a validated fact are unavailable with clamped, overflow-checked ranges. M4A zero/all-ones duration, zero timescale, fragmentation, or ambiguous enabled audio tracks are unavailable unless explicitly supported by deterministic logic.
- The fixture acceptance matrix covers all valid, sentinel, malformed, fragmented, ambiguous, and unsupported cases with independent exact expectations and unknown assertions.
- Browser-decoded duration is an outward-rounded estimate whose error includes codec maximum delay/padding plus one context-rate sample. Its interval must fit within the prior estimate and wholly clear decision edges; otherwise unknown.
- Unsupported M4A edit semantics may decode only when validated mdhd evidence supplies the projection upper bound; otherwise unknown.

## Seventh verdict: CHANGES

Three medium false-pass paths remained:

1. Container header duration facts were not cross-checked against FLAC frames, WAV format invariants, or M4A sample tables; safe clamping could be mistaken for evidence.
2. Unsupported M4A edit semantics could still invoke decode.
3. Decoded fallback evidence could produce pass despite codec delay/padding or contradictory/truncated prior evidence.

## Seventh revision disposition

- FLAC exact duration requires nonzero sample rate/total and agreement with the validated last frame. WAV exact duration requires consistent nonzero channel/rate/bits, blockAlign, byteRate, aligned bounded data, and supported uncompressed format. M4A exact duration requires mdhd/stts agreement. Clamping is only parsing safety and never exact evidence.
- Unsupported M4A edit semantics are always unknown and never decoded in the MVP.
- Decoded fallback remains an estimate and can only escalate to warn/fail when its bounded interval stays inside prior evidence and clears the relevant edge. It cannot produce pass; independent complete-decode proof is deferred.
- Fixtures now include every header mismatch, empty/unsupported edit, and truncated/abandoned decode case.

## Eighth verdict: CHANGES

Three medium false-pass gaps remained: M4A exactness did not prove sample counts, sample byte mapping, and edit ranges; decode could shrink a fail-possible upper bound; and “empty edit” conflated a media_time=-1 entry with a zero-entry elst box.

## Eighth revision disposition

- Exact M4A requires stts sample count equal to stsz, overflow-checked stsc plus stco/co64 ranges wholly inside File and mdat, and supported edit media ranges within mdhd duration. Fixtures cover count, truncation, offset, overflow, mdat, and edit-range mismatches.
- Decode only raises the prior lower bound: [max(lo, decodedLo), hi]. It never shrinks hi or produces pass. A warn-like truncated decode with hi beyond fail stays fail-possible/unknown unless its lower bound proves fail.
- Absent elst means no edit. A supported empty-edit entry has media_time=-1 and positive duration. A present zero-entry elst is unsupported and unknown. Fixtures distinguish all three.

## Ninth verdict: CHANGES

Three medium gaps remained: M4A presentation/edit arithmetic and sample-table layout were not fully proven; SECURITY had lost explicit FLAC/WAV/overflow requirements; and decode did not require a known codec delay/padding bound.

## Ninth revision disposition

- M4A with elst uses exact presentation duration equal to the sum of segment durations in validated mvhd timescale, rounded up. Edit media ranges use overflow-safe cross multiplication and stay within mdhd duration; version/rate/timescales and leading-empty/trim shape are explicit.
- Exact sample layout requires stts count equal stsz, stsc first_chunk starting at 1 and strictly increasing, implied sample total equal stsz, valid sample-description references, and checked stco/co64 ranges inside File and mdat. mdat size-zero and largesize semantics are explicit.
- SECURITY again states FLAC last-frame, WAV header/formula, and checked-overflow rules.
- Decode requires a tested finite codec/decoder delay-padding bound. Unknown bound remains unknown and does not decode.
- Fixtures cover truncation/count/offset/description/mdat/edit/timescale cases and known versus unknown codec bounds.

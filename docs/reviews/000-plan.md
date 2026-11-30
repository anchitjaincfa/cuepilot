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

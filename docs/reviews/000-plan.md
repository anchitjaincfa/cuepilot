# Claude Review 000: Product and Architecture Plan

## Scope

Independent review of CuePilot's product, architecture, privacy, testing, and deployment plan before implementation.

## First verdict: CHANGES

Blockers: open `appliesTo`; no unknown; ambiguous duration/tolerance; false Web Audio assumptions; unbounded decode; incomplete CSP; unenforced privacy; delayed tests.

## First revision

Added closed applicability; explicit result states; integer-ms tolerance; magic detection; 60 MB/bounded decode; nonce CSP; privacy tests; tests per milestone.

## Second verdict: APPROVE

Medium findings folded in: complete CSP; Toolbar/analytics off; duration source/estimate uncertainty; engine/timezone staleness; SHA-256 plus bytes; worker hashing; centralized result precedence.

## Third verdict: CHANGES

Gaps: static deployment versus nonce; underspecified formats/sniff/parser/decode/cancellation; ambiguous duration equality; severity/readiness conflation; incomplete resolution/fingerprint/time contracts; missing audit/exact-SHA gate; incomplete privacy/storage allowlists; unclear seed/export provenance.

## Third revision

Added per-request rendering; bounded MP3/WAV/M4A/FLAC inspection; exact edge table; separate readiness; fingerprint-bound warning/human review; complete staleness; audit/review gate; context request/storage allowlists; invented seeds and safe export rules.

## Fourth verdict: CHANGES

Six medium documentation gaps remained:

1. Unavailable duration, exact interval-edge crossing, MP3 CBR estimation/error, and decode ordering/projection eligibility were not exact.
2. MP3 ID3v2 skipping, classification-versus-duration seek scope, tail `moov`, and the incremental SHA implementation/oracle were unnamed.
3. Human review could not both remain unknown and permit ready.
4. Old failures could outrank stale evidence, and `validUntil` derivation was optional without a rule.
5. The exact-SHA gate assumed enforceable repository rules and risked a post-review commit loop; source limitations were incomplete.
6. CSP did not address React inline style attributes, and privacy allowlists omitted RSC prefetch/worker requests.

## Fourth revision and disposition

- Unavailable is unknown. Edge crossing is exactly `d-e <= edge < d+e`. MP3 CBR estimation uses payload size/bitrate with an explicit error bound. Resolution order is parse, bounded estimate, then eligible bounded main-thread decode only for near-edge unknown; unknown projection inputs prohibit decode.
- MP3 classification validates and skips ID3v2 declared size. The 64 KB limit is classification-only; duration uses bounded seeks/box walks including tail `moov`. SHA uses lockfile-pinned `@noble/hashes` incrementally with Web Crypto oracle tests.
- Human attestation derives a visible, fingerprint-bound resolved warning from a human-reviewable raw unknown. It never becomes pass but may satisfy ready.
- Stale/mismatched runs are incomplete regardless of old failures. Time rules emit boundaries; `validUntil` is their earliest and is absent only when none exists.
- Exact-SHA approval lives in PR status/comment, never a post-review commit. If rules cannot enforce it, the gate is procedural. Invented-source and production-verification limitations are explicit.
- CSP allows `style-src-attr 'unsafe-inline'` only for React style props, keeps scripts nonce-strict, documents the tradeoff, and tests zero violations. Privacy allows only enumerated same-origin RSC/prefetch and worker requests.

All fourth-review findings are now incorporated. Rereview must target the new exact head SHA.

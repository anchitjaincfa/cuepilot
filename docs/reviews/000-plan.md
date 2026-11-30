# Claude Review 000: Product and Architecture Plan

## Scope

Independent review of CuePilot's product, architecture, privacy, testing, and deployment plan before implementation.

## First verdict: CHANGES

Blockers: open-ended `appliesTo`; no unknown state; unspecified duration/tolerance; false Web Audio metadata assumptions; unbounded mobile decode memory; incomplete CSP; unenforced privacy; tests delayed.

## First revision

Added a closed applicability union; `pass | warn | fail | unknown | not_applicable`; integer-ms duration/tolerance/near-limit behavior; magic-byte detection; 60 MB cap and bounded decode; nonce CSP; privacy-network tests; and tests per milestone.

## Second verdict: APPROVE

Medium findings folded in: complete CSP; Vercel Toolbar/analytics off; `durationSource` and estimated-near-edge unknown; engine/timezone staleness; SHA-256 plus byte length; worker hash progress; centralized result precedence.

## Third verdict: CHANGES

Claude's PR review found the plan still insufficiently executable and internally inconsistent:

- Static deployment could not provide a per-request CSP nonce.
- The supported formats, sniff budget, parser/fallback limits, and cancellation truthfulness were unspecified.
- Duration edge equality and estimate uncertainty were ambiguous.
- Rule severity was conflated with operational readiness.
- Warning resolution, human-reviewable unknown, and resolution invalidation needed explicit contracts.
- Fingerprinting omitted inspector/rule-content/declared-input identity and time validity.
- CI lacked dependency audit and an exact reviewed-SHA gate.
- Privacy tests lacked context-level request and full storage allowlists.
- Demo provenance and non-ready export behavior were unclear.

## Third revision and disposition

The plan now requires:

- Per-request Vercel rendering with middleware nonce and no product-data APIs.
- MP3/WAV/M4A/FLAC allowlist, 60 MB cap, 64 KB worker classification, mismatch evidence, container duration parsing, `durationSource + estimateErrorMs`, and 128 MB/15-second bounded fallback with honest cancellation.
- Incremental worker SHA-256 in 4 MB chunks and known/boundary test vectors.
- A normative edge table where `L = limit + tolerance`.
- Separate `blocked | incomplete | needs_attention | ready` readiness with unknown/stale/no-run/no-music/zero-applicable as incomplete and fresh evidence required for ready.
- Policy-declared resolvable warnings; distinctly labeled staff-confirmed `humanReviewable` unknown that remains incomplete; fingerprint-bound resolutions.
- Fingerprints containing music hash/bytes, inspector version, rule content hash, engine, timezone, and declared inputs, plus `evaluatedAt/validUntil`.
- CI audit and a required Claude status for the exact reviewed head SHA.
- Browser-context request allowlist and enumerated storage allowlist tests.
- Wholly invented/labeled seeds; stale export blocking; `DRAFT — NOT READY` for fresh non-ready exports.

This third CHANGES verdict is addressed in PRODUCT.md, ARCHITECTURE.md, and SECURITY.md. The PR must be rereviewed at its new head SHA before merge.

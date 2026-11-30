# Claude Review 000: Product and Architecture Plan

## Scope

Independent review of CuePilot's initial product, architecture, privacy, testing, and deployment plan before implementation.

## First verdict: CHANGES

Claude found blocking ambiguity and unsafe assumptions:

1. `appliesTo` was open-ended and not exhaustively validatable.
2. The result model lacked an explicit unknown state.
3. Duration units, tolerance, and near-limit semantics were unspecified.
4. The plan assumed Web Audio reliably supplied metadata.
5. Mobile decode memory was unbounded.
6. Content Security Policy was incomplete.
7. The no-upload privacy statement was not enforceable.
8. Tests were delayed to a late phase.

## Revisions

- Closed discriminated `appliesTo` union.
- `pass | warn | fail | unknown | not_applicable`.
- Integer milliseconds, per-rule tolerance, and near-limit band.
- Header/magic-byte detection; MIME/extension are advisory.
- 60 MB cap, bounded/cancellable decode, aggressive buffer release.
- Nonce CSP and security headers.
- Network instrumentation proving audio never leaves the browser.
- Tests in every milestone.

## Second verdict: APPROVE

Claude approved the revision with medium findings folded into implementation:

- Complete CSP including `default-src`, `style-src`, `img-src`, `font-src`, and `form-action`.
- Keep Vercel Toolbar and analytics off.
- Record `durationSource`; estimated near-limit duration is unknown pending bounded decode.
- Include engine version and competition/timezone in staleness.
- Fingerprint with SHA-256 plus byte length.
- Hash in a worker with progress/cancellation.
- Centralize precedence: `fail > unknown > unresolved warn > pass > resolved warn/not_applicable`.

## Disposition

All findings are incorporated into PRODUCT.md, ARCHITECTURE.md, and SECURITY.md as release constraints. Each later PR requires relevant tests and a fresh Claude review before merge.

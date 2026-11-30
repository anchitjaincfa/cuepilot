# CuePilot Architecture

## System shape

CuePilot begins as a statically deployable Next.js TypeScript application on Vercel. The demo is local-first: seeded data and changes live in the browser, audio inspection is client-side, and no production backend or audio upload exists.

```text
Browser UI
  -> application services
  -> deterministic preflight engine -> versioned rule fixtures
  -> safe audio inspector -> SHA-256 Web Worker
  -> IndexedDB/local demo persistence

GitHub Actions: lint -> typecheck -> unit/privacy -> e2e -> build
Vercel: immutable deployment of main
```

## Layers

- **Presentation:** Next.js App Router, React, semantic HTML, tokens, responsive components.
- **Application:** assign music, run preflight, resolve warnings, calculate readiness.
- **Domain:** framework-free types and pure rules. No React, browser, or persistence imports.
- **Infrastructure:** IndexedDB, inspector, worker, seed loader, export/print adapter.

Dependencies point inward. Domain output is serializable and deterministic.

## Core model

`Studio`, `Season`, `Competition`, `RuleSet`, `Rule`, `Routine`, `Entry`, `MusicAsset`, `MusicVersion`, `PreflightRun`, `CheckResult`, `Resolution`, and `ReadinessRollup`.

A referenced `RuleSet` is immutable. It includes source URL, effective date, captured-at time, competition/timezone context, and schema version. A `MusicVersion` stores safe metadata only: display name, byte length, detected format, SHA-256, duration milliseconds, `durationSource`, and inspection status.

## Applicability and outcomes

`appliesTo` is a closed discriminated union. Result state is exactly `pass | warn | fail | unknown | not_applicable`. Readiness aggregation is centralized and tested:

`fail > unknown > unresolved warn > pass > resolved warn/not_applicable`

The UI never invents rollup logic.

## Audio pipeline

1. Enforce the 60 MB limit before decode.
2. Read a prefix and identify format from magic bytes.
3. Reject unsupported or contradictory files explainably.
4. Extract reliable metadata without full decode when possible.
5. For missing or boundary-adjacent duration, use bounded decode with time/memory limits.
6. Record `durationSource`: `container | decoded | estimated | unavailable`.
7. Estimated near-limit duration returns `unknown`.
8. Hash in a SHA-256 Web Worker with progress and cancellation.
9. Release ArrayBuffers and AudioBuffers promptly.

Web Audio is not treated as a universal parser; failure becomes an actionable unknown.

## Cache and staleness

The cache fingerprint covers music SHA-256 and byte length, rule-set version, engine version, competition/timezone context, and relevant routine attributes. A change to any part makes the run stale and blocks readiness export until rerun.

## Persistence

A repository interface has IndexedDB and in-memory implementations. Migrations are explicit; reset restores seeds. Audio bytes are never persisted. A future authenticated backend can implement the same contracts.

## Testing

Tests arrive with their protected behavior:

- Unit and boundary tables for applicability, duration/tolerance, rollups, fingerprints, fixtures.
- Inspector tests for magic bytes, size cap, corrupt input, cancellation, and estimated near-limit behavior.
- Privacy-network tests instrument fetch/XHR/beacon/WebSocket and prove no audio bytes or identifiers transmit.
- Integration tests cover coordinator flow and stale runs.
- End-to-end tests cover remediation at desktop/mobile sizes.
- GitHub Actions runs install, lint, typecheck, tests, and production build.

## Remote-only delivery

No project checkout or build is created on the user's computer. Agents write through GitHub APIs on isolated branches. GitHub-hosted Actions is verification. Each milestone receives Claude review from its remote PR diff before merge.

## Deployment

Vercel imports the private repository and deploys `main`. Preview deployments support review. Vercel Toolbar and analytics remain disabled. No environment secret is required for this local-first demo.

# ADR 0001: Local-first competition-music preflight

- Status: Accepted
- Date: 2026-11-29

## Context

Dance studios need to validate competition music without creating a new copyright, privacy, retention, and operational burden. The first product milestone must deploy without paid infrastructure or secrets.

## Decision

The MVP decodes and inspects audio in the browser. Versioned studio, season, routine, and result metadata will use a validated IndexedDB persistence boundary in a later milestone. Audio bytes remain in memory and are not persisted.

The preflight engine has two deterministic stages:

1. Analyze a local file into an audio profile.
2. Evaluate the profile and routine metadata against an immutable rule-pack version.

Persisted state is parsed at the trust boundary with Zod. Validation includes ISO dates, UUIDs, uniqueness, and studio → season → routine referential integrity.

## Schema migrations

Every persisted payload carries a literal `schemaVersion`. Readers must reject unknown versions rather than silently discarding or coercing data. A schema change requires:

1. A pure, fixture-tested migration from each supported prior version.
2. Parse and referential-integrity validation after migration.
3. An atomic IndexedDB transaction that preserves the old payload until the new payload commits.
4. A recovery/export path if migration fails.
5. A documented retention window before an old version becomes unsupported.

## Consequences

Benefits include no server storage, a legible privacy promise, a smaller attack surface, and possible offline analysis. Tradeoffs include varying browser codec support, strict resource limits, deferred cross-device collaboration, and the operational work of authoritative rule maintenance.

Any move to cloud audio processing requires a new ADR, retention controls, encryption, signed URLs, tenant isolation, and a threat-model update.

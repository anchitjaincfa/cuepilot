# CuePilot Product Plan

## Product thesis

CuePilot is a competition-music preflight and season-readiness workspace for dance studios. It helps staff match routines and music against each competition's rules before submission and then track evidence-backed readiness.

The initial wedge is deliberately narrow: prevent rejected or late music. CuePilot is a validation aid, never a guarantee. Every result explains what was checked, what remains unknown, and which versioned source supports it.

## Users

- **Studio owner/director:** sees season risk, deadlines, and readiness.
- **Competition coordinator:** assigns music, runs checks, resolves eligible warnings, and exports checklists.
- **Teacher/choreographer:** supplies the correct music version and completes human-review tasks.

## MVP journey

1. Open a demo workspace containing clearly labeled, wholly invented 2027 studios, competitions, routines, rule sources, and deadlines.
2. Review events, entries, readiness, and unresolved findings.
3. Select an audio file. CuePilot inspects it locally; no audio bytes are uploaded, persisted, or sent to an API.
4. Assign the inspected music version to entries and competitions.
5. Run deterministic checks against immutable, versioned rule fixtures.
6. Review state, evidence, rule provenance, and remediation.
7. Resolve only policy-eligible warnings, or record a distinctly labeled staff confirmation for a human-reviewable unknown.
8. Export a normal checklist only when ready. A fresh but non-ready run may export only a conspicuous `DRAFT — NOT READY` report; stale evidence blocks export.

## MVP scope

### Included

- Responsive dashboard, routines, competitions, preflight, and privacy/settings surfaces.
- Invented seeds; no copied competition rules or real studio/customer data.
- Deterministic engine and versioned fixtures.
- MP3, WAV, M4A, and FLAC allowlist.
- 64 KB worker-side magic-byte classification; extension and MIME are untrusted hints.
- Container duration parsing with bounded decode fallback.
- Exact duration/tolerance semantics and honest unknowns.
- Client-side demo persistence, accessible UX, and printable/exportable readiness reports.
- Tests in every milestone, GitHub Actions verification, Claude review, and Vercel deployment.

### Excluded

Server-side product-data APIs, audio storage/distribution, automated portal submission, editing/transcoding, payments, scraping, production accounts, and production database storage.

## Rule contract

`appliesTo` is a closed union: audio file, routine, entry, or event. Results are exactly `pass | warn | fail | unknown | not_applicable`. Each finding contains the rule content hash, rule-set and engine versions, source URL/effective date, measured and expected values, duration evidence when relevant, and an explanation.

An extension/MIME versus magic-byte mismatch is recorded as evidence metadata. A competition rule decides whether that mismatch is informational, a warning, or a failure; the inspector does not silently rename or reinterpret it.

### Duration decision table

All values are integer milliseconds. For a maximum `limitMs` and explicit non-negative `toleranceMs`, define `L = limitMs + toleranceMs`.

| Evidence | Condition | Result |
|---|---|---|
| Exact container/decoded | `d <= limitMs` | pass |
| Exact container/decoded | `limitMs < d <= L` | warn |
| Exact container/decoded | `d > L` | fail |
| Estimated interval | `d + estimateErrorMs <= limitMs` | pass |
| Estimated interval | `d - estimateErrorMs > limitMs` and `d + estimateErrorMs <= L` | warn |
| Estimated interval | `d - estimateErrorMs > L` | fail |
| Estimated interval | crosses `limitMs` or `L` | unknown |

`durationSource` is `container | decoded | estimated | unavailable`. Estimated evidence must include a non-negative `estimateErrorMs`; an estimate near either edge is unknown until bounded decode provides exact evidence.

## Readiness is not rule severity

`ReadinessRollup` is `blocked | incomplete | needs_attention | ready`:

1. **blocked:** at least one applicable failure.
2. **incomplete:** no music, no run, stale run, zero applicable checks, or any applicable unknown.
3. **needs_attention:** fresh applicable evidence with no failure/unknown, but at least one unresolved warning.
4. **ready:** music exists; the run is fresh; at least one check applies; every applicable result is pass or an eligible resolved warning.

Rule aggregation remains `fail > unknown > unresolved warn > pass > resolved warn/not_applicable`, but presentation uses the readiness model above.

A warning is resolvable only when its rule declares `resolutionPolicy: acknowledge | override_with_reason`. Resolution records actor, reason, timestamp, and evidence fingerprint. Unknown is never resolved into pass. A rule may declare `humanReviewable`; staff confirmation is stored and displayed as **Staff-confirmed human review**, remains an unknown result, and therefore keeps readiness incomplete.

## File-inspection limits

- Allow only MP3, WAV, M4A, and FLAC identified from the first 64 KB in a worker.
- Reject above 60 MB before inspection/decode.
- Parse duration from MP3 frame/Xing/VBRI, WAV RIFF chunks, M4A ISO-BMFF timing boxes, or FLAC STREAMINFO where valid.
- Fallback decode only if projected PCM is at most 128 MB and the operation stays within a 15-second budget.
- Hash incrementally in a worker using 4 MB chunks, with progress and cooperative cancellation.
- Cancellation is honest: parsing/hashing stops between chunks; browser `decodeAudioData` may not be interruptible, so CuePilot ignores and releases a late result rather than claiming the platform operation was cancelled.

## Evidence fingerprint and staleness

The fingerprint includes music SHA-256 and byte length, `inspectorVersion`, rule content hash, engine version, competition timezone, and declared rule inputs. Resolutions are bound to this fingerprint and stop applying when it changes.

Each run also records `evaluatedAt` and optional `validUntil`. It is stale when the fingerprint changes, its validity expires, or the relevant timezone-derived date context changes.

## Success and delivery gates

- Identical evidence and rules produce identical output.
- No audio bytes leave the browser or enter persistent storage.
- Core flows work at 360 px, desktop, and keyboard-only.
- CI passes lint, types, unit/integration/privacy/e2e tests, build, and high-severity audit gate.
- A required Claude review status approves the exact PR head SHA; any push invalidates it.
- Production uses per-request rendering for nonce CSP and contains no product-data API.

Milestones: plan; foundation; inspection/engine; coordinator experience; hardening; Vercel deployment. Tests ship with every milestone.

# CuePilot Product Plan

## Product thesis

CuePilot is a competition-music preflight and season-readiness workspace for dance studios. It gives studio staff one trustworthy place to match routines and music files against each competition's rules before submission, then track readiness through the season.

The initial wedge is deliberately narrow: prevent rejected or late music. The product does not promise acceptance; it explains what it checked, what it could not determine, and which source rule supports each result.

## Users and jobs

- **Studio owner/director:** sees season-wide risk, deadlines, and readiness.
- **Competition coordinator:** imports routines, selects events, resolves warnings, and exports a submission checklist.
- **Teacher/choreographer:** supplies the correct music version and understands required edits.
- **Future team member:** handles billing, permissions, and audit history.

## MVP user journey

1. Open a demo studio workspace with a seeded 2027 season.
2. Review a dashboard of events, routines, deadlines, and unresolved findings.
3. Add or select an audio file. In the browser, CuePilot verifies file signatures and records safe metadata; the MVP does not upload real music.
4. Assign a routine and music version to competitions.
5. Run deterministic preflight checks against versioned rule sets.
6. Review every result with severity, measured and expected values, rule source, and remediation.
7. Resolve eligible warnings, replace a file, or complete a human-review task.
8. Export or print a readiness checklist.

## MVP scope

### Included

- Responsive dashboard, routines, competitions, preflight detail, and privacy settings.
- Seeded data for multiple routines and competitions.
- Deterministic rules engine with versioned fixtures.
- File validation from header/magic bytes; extension and MIME are advisory.
- Duration validation in integer milliseconds with explicit tolerance and near-limit behavior.
- Closed applicability and explicit result states.
- Client-side demo persistence; no real audio upload.
- Accessible keyboard operation, focus states, reduced motion, and WCAG AA contrast.
- Unit, integration, privacy-network, and end-to-end smoke tests in GitHub Actions.
- Vercel deployment from the private GitHub repository.

### Excluded

Server-side audio storage, automated portal submission, editing/transcoding, billing, rule scraping, production authentication, and production database storage.

## Rule and result contract

Rules use a closed `appliesTo` union. Initial targets are audio file, routine, entry, and event. A non-applicable rule returns `not_applicable`; missing or unreliable evidence returns `unknown`.

Result states are `pass | warn | fail | unknown | not_applicable`. Warnings may be unresolved or resolved with an auditable reason. Rollup precedence is:

`fail > unknown > unresolved warn > pass > resolved warn/not_applicable`

Every finding includes rule-set version, source URL, source effective date, engine version, measured/expected values when available, and an explanation.

Durations are integer milliseconds. Each duration rule declares tolerance. Values in a near-limit band are not silently passed. If duration is estimated, a near-limit result is `unknown` until bounded decode confirms it. `durationSource` records the evidence.

## File handling

- Detect formats from header/magic bytes.
- Reject files above 60 MB before decode.
- Use bounded decode and release buffers promptly on mobile.
- Compute SHA-256 in a worker with progress and cancellation.
- Store SHA-256 with byte length.
- Never transmit audio bytes; privacy tests enforce this.

## Success criteria

- Each non-passing result has an understandable next action.
- Identical input and rule-set versions produce identical output.
- No real audio bytes leave the browser.
- CI passes lint, types, unit/privacy/e2e tests, and production build.
- Core flows work at 360 px and desktop with keyboard-only navigation.
- Production exposes security headers and a complete CSP.
- New rule fixtures require no presentation-code changes.

## Delivery milestones

1. Plan: product, architecture, security, review record.
2. Foundation: Next.js, design tokens, CI, domain types, fixtures, tests.
3. Preflight: safe inspection, fingerprint worker, rules engine, privacy tests.
4. Experience: dashboard and coordinator workflow with responsive/a11y tests.
5. Hardening: security, performance, e2e, Claude review and remediation.
6. Deploy: Vercel import, production smoke tests, documentation.

Tests ship in every milestone, never as a final clean-up task.

## Later roadmap

Production auth and tenant isolation; encrypted storage with retention; reviewed rule ingestion; audio editing; calendar and fee billing; roster/portal integrations; cheer and skating rule packs.

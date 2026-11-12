# ADR-0005: Strict 250 LOC Source File Size Governance

## Status

**Accepted**

## Date

2026-11-12

## Context

Automora will be developed primarily using AI coding agents and human engineers working collaboratively. Experience shows that source files exceeding 300–500 lines suffer from high defect rates, degraded AI agent context retention, hallucinated edits, and poor separation of concerns.

## Decision

We enforce a **strict limit of 250 lines of code (LOC)** per implementation source file (`src/**/*.ts`, `src/**/*.tsx`, `src/**/*.js`).

- Files between 200 and 250 LOC emit warnings.
- Files exceeding 250 LOC fail automated CI checks via `scripts/check-file-sizes.js`.
- Large files must be decomposed into small, single-responsibility units (extracting value objects, domain services, or sub-components).

## Alternatives Considered

1. **No Automated File Size Limits:** Rejected. Leads inevitably to monolithic 1,000+ line services and components that degrade AI agent comprehension.
2. **Strict ESLint `max-lines`:** Considered, but custom script `scripts/check-file-sizes.js` provides superior error reporting, sorting by largest files, and tailored exclusion handling.

## Consequences

- **Positive:** Pristine separation of concerns, high cognitive clarity, vastly improved AI coding agent accuracy and minimal diff conflicts.
- **Negative / Risks:** Developers must spend deliberate effort decomposing large forms or state machines into cohesive sub-units rather than appending code to a single file.

## References

- [FILE_SIZE_AND_COMPLEXITY.md](file:///home/anwar/Workspace/personal/automora/docs/03-engineering/FILE_SIZE_AND_COMPLEXITY.md)
- [AGENTS.md](file:///home/anwar/Workspace/personal/automora/AGENTS.md)

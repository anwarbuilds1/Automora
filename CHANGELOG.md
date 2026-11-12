# Changelog

All notable changes to the **Automora** platform will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added

- Enterprise-grade engineering documentation and repository governance framework.
- Core governance manifests: `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `CODE_OF_CONDUCT.md`.
- Automated GitHub Actions CI workflow covering linting, type-checking, 250 LOC size validation, and security auditing.
- Automated file-size enforcement script (`scripts/check-file-sizes.js`) capping source files at 250 LOC.
- Architecture Decision Records:
  - `ADR-0001`: Selection of Modular Monolith Architecture.
  - `ADR-0002`: PostgreSQL Database and Schema Management.
  - `ADR-0003`: Multi-Tenancy Strategy with Row-Level Security (RLS).
  - `ADR-0004`: In-Process Typed Event Bus for Module Decoupling.
  - `ADR-0005`: Source File Size and Complexity Governance (250 LOC).
  - `ADR-0006`: Quotation Revision Immutability and Approval Invariants.
- Initial repository audit and gap analysis reports under `docs/audits/`.
- Complete documentation suites across 11 directories (`00-introduction` through `11-ai-development`).
- Comprehensive Mermaid diagrams for System Context, Container Architecture, Module Boundaries, Data Flows, Quotation Lifecycles, Revisions, Approvals, and ERD.

### Changed

- Initialized repository on default branch `main`.

---

## [0.1.0-alpha] - 2026-11-12

- Baseline engineering governance and repository scaffolding established.

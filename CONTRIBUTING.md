# Contributing to Automora

Thank you for your interest in contributing to **Automora** ("The Operating System for Industrial Businesses").

Automora is an enterprise-grade platform developed collaboratively by human software engineers and AI coding agents. To maintain consistency, high reliability, and architectural purity across thousands of changes, all contributors must strictly adhere to the standards outlined in this guide.

---

## 1. Core Principles & Governance Rules

1. **Modular Monolith Discipline:** Respect module boundaries. Never perform deep imports into internal files of another module. Always import via the module's public entry point (`@/modules/<name>`).
2. **250 Lines of Code Rule:** No source file may exceed **250 lines of code** (target: 50–200 lines). Refactor large classes or components into cohesive sub-units.
3. **No Product Feature Hallucinations:** Never commit placeholder features, false tests, or fake mocks as "completed". All implementations must be grounded in verified business requirements.
4. **Documentation Synchronization:** Code changes that modify schemas, APIs, workflows, or architectural patterns must include corresponding updates to the documentation under `docs/`.
5. **AI Coding Agents:** If you are an AI coding agent or utilizing one, you **must** read and follow [AGENTS.md](AGENTS.md) and [DEVELOPMENT_PROTOCOL.md](docs/11-ai-development/DEVELOPMENT_PROTOCOL.md).

---

## 2. Development Setup

### 2.1 Prerequisites

- Node.js `>= 20.20.0` LTS
- pnpm `>= 12.0.0`
- PostgreSQL `16.x` (or Docker for local container)
- Git `>= 2.40.0`

### 2.2 Getting Started

```bash
# Clone the repository
git clone https://github.com/anwarbuilds1/Automora.git
cd Automora

# Install dependencies deterministically
pnpm install

# Verify code formatting and linting
pnpm lint
pnpm format:check

# Run file size governance check
pnpm check-size

# Run markdown link validation
pnpm lint:links

# Run test suite against PostgreSQL
pnpm test
```

---

## 3. Mandatory Pull Request & Branching Policy

All contributions targeting `main` must follow this workflow:

1. **No Direct Development Commits to `main`:** Direct pushes to `main` are strictly prohibited.
2. **Descriptive Branch Naming:** All work must occur on a dedicated branch using the convention:
   - `feat/<description>`: New platform capability or domain feature
   - `fix/<description>`: Defect fix or bug remediation
   - `refactor/<description>`: Code restructuring with zero functional changes
   - `docs/<description>`: Documentation additions or updates
   - `test/<description>`: Test suite expansion or test fixes
   - `chore/<description>`: Build, dependency, or configuration updates
3. **Conventional PR Title Convention:**
   - Format: `<type>(<scope>): <short imperative description>`
   - Supported types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`, `ci`, `build`, `security`.
   - Examples:
     - `feat(approvals): introduce approval policy foundation`
     - `fix(quotation): prevent modification of submitted revisions`
     - `docs(architecture): document Cloudflare deployment`
     - `test(tenancy): verify cross-tenant isolation`
   - Generic titles (`Updates`, `Bug fixes`, `Changes`, `Final changes`, `Miscellaneous`) are strictly rejected.
4. **Mandatory PR Description Template:** Every PR must fill out all 11 sections in [.github/pull_request_template.md](.github/pull_request_template.md).
5. **Merge Requirements:** A PR is not ready for merge while any CI quality gate is failing:
   - `pnpm format:check`
   - `pnpm check-size`
   - `pnpm lint`
   - `pnpm typecheck`
   - `pnpm test`
   - `pnpm lint:links`
   - `pnpm audit`

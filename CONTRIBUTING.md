# Contributing to Automora

Thank you for your interest in contributing to **Automora** ("The Operating System for Industrial Businesses").

Automora is an enterprise-grade platform developed collaboratively by human software engineers and AI coding agents. To maintain consistency, high reliability, and architectural purity across thousands of changes, all contributors must strictly adhere to the standards outlined in this guide.

---

## 1. Core Principles & Governance Rules

1. **Modular Monolith Discipline:** Respect module boundaries. Never perform deep imports into internal files of another module. Always import via the module's public entry point (`@/modules/<name>`).
2. **250 Lines of Code Rule:** No source file may exceed **250 lines of code** (target: 50–200 lines). Refactor large classes or components into cohesive sub-units.
3. **No Product Feature Hallucinations:** Never commit placeholder features, false tests, or fake mocks as "completed". All implementations must be grounded in verified business requirements.
4. **Documentation Synchronization:** Code changes that modify schemas, APIs, workflows, or architectural patterns must include corresponding updates to the documentation under `docs/`.
5. **AI Coding Agents:** If you are an AI coding agent or utilizing one, you **must** read and follow [AGENTS.md](file:///home/anwar/Workspace/personal/automora/AGENTS.md) and [DEVELOPMENT_PROTOCOL.md](file:///home/anwar/Workspace/personal/automora/docs/11-ai-development/DEVELOPMENT_PROTOCOL.md).

---

## 2. Development Setup

### 2.1 Prerequisites

- Node.js `20.x` LTS
- pnpm `12.x`
- PostgreSQL `16.x`
- Docker & Docker Compose (optional for local database container)

### 2.2 Getting Started

```bash
# Clone the repository
git clone https://github.com/automora/automora.git
cd automora

# Install dependencies deterministically
pnpm install

# Verify code formatting and linting
pnpm lint
pnpm format:check

# Run file size governance check
pnpm check-size

# Run test suite
pnpm test
```

---

## 3. Git Branching & Workflow

We follow a disciplined branch strategy:

- `main`: Protected production-ready branch. Direct pushes are prohibited.
- `develop`: Integration branch for pre-release validation.
- `feature/<module>-<description>`: New functional capabilities (e.g., `feature/crm-lead-capture`).
- `fix/<module>-<description>`: Bug fixes (e.g., `fix/quotation-tax-calc`).
- `refactor/<module>-<description>`: Code restructuring with zero behavioral changes.
- `docs/<description>`: Pure documentation updates.

---

## 4. Conventional Commits Standard

All commits must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```text
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

### 4.1 Permitted Types

- `feat`: New user-facing or platform capability.
- `fix`: Bug fix.
- `refactor`: Code restructuring without bug fixes or feature additions.
- `docs`: Documentation updates only.
- `test`: Adding or correcting tests.
- `perf`: Performance optimizations.
- `chore`: Build scripts, dependencies, tooling updates.
- `ci`: CI/CD workflow modifications.

### 4.2 Standard Scopes

- `crm`, `enquiries`, `quotations`, `approvals`, `bom`, `orders`, `projects`, `auth`, `database`, `api`, `devops`, `governance`.

### 4.3 Examples

```text
feat(quotations): implement margin threshold approval trigger
fix(crm): resolve duplicate customer account creation
docs(architecture): document quotation revision state machine
test(approvals): add test for multi-level approval escalation
```

---

## 5. Pull Request Guidelines

Before opening a Pull Request:

1. Ensure your branch is rebased on the latest `main` (or `develop`).
2. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm check-size`.
3. Complete the [Pull Request Template](file:///home/anwar/Workspace/personal/automora/.github/pull_request_template.md).
4. Update `CHANGELOG.md` under the `[Unreleased]` section.
5. Ensure your PR addresses a single logical concern. Do not bundle unrelated changes.

# Developer Getting Started Guide: Automora

## 1. Welcome to Automora Engineering

This guide walks you through setting up your local environment, understanding the modular monolith repository layout, running quality checks, and submitting your first change.

---

## 2. Prerequisites & Environment Check

Verify your system has the verified runtime versions:

```bash
node -v   # Expected: v20.x
pnpm -v   # Expected: v12.x
git --version
```

---

## 3. Local Installation & Build

```bash
# 1. Install dependencies
pnpm install

# 2. Run file size checker (enforces 250 LOC rule)
pnpm check-size

# 3. Run linting & type checks
pnpm lint
pnpm typecheck

# 4. Run test suite
pnpm test
```

---

## 4. Key Rules for Developers

1. **Never exceed 250 LOC per source file.**
2. **Never import directly across module internal files.** Use `@/modules/<name>` public exports.
3. **Always ensure `organization_id` is present on persistent data.**
4. **Follow Conventional Commits:** `feat(scope): message` or `fix(scope): message`.

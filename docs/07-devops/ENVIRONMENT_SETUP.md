# Local Environment Setup Guide: Automora

## 1. Prerequisites

Ensure your development host has the following tools installed:

- **Node.js:** `>= 20.20.0` LTS
- **Package Manager:** `pnpm` `>= 12.0.0`
- **Database:** PostgreSQL `16.x` (or Docker for local containerized DB)
- **Git:** `>= 2.40.0`

---

## 2. Step-by-Step Local Setup

### Step 1: Clone Repository

```bash
git clone https://github.com/automora/automora.git
cd automora
```

### Step 2: Install Dependencies

```bash
pnpm install
```

### Step 3: Setup Environment Configuration

```bash
cp .env.example .env
# Edit .env to set your local database connection string
```

### Step 4: Run Quality Gates Locally

```bash
# Verify code formatting and linting
pnpm lint
pnpm format:check

# Run strict 250 LOC source file governance check
pnpm check-size

# Run TypeScript compilation check
pnpm typecheck

# Run test suite
pnpm test
```

# CI/CD Pipeline & Automated Quality Gates: Automora

## 1. CI/CD Pipeline Architecture Diagram

```mermaid
flowchart TD
    subgraph PR_Pipeline["Pull Request Pipeline (GitHub Actions)"]
        PR_TRIGGER["PR Created / Updated"] --> INSTALL["Install Dependencies (pnpm)"]
        INSTALL --> LINT["Format & ESLint Check"]
        INSTALL --> SIZE["Enforce 250 LOC File Limit (check-size)"]
        INSTALL --> TYPECHECK["TypeScript Strict Compilation (tsc)"]
        INSTALL --> TESTS["Execute Unit & Integration Tests (Vitest)"]
        INSTALL --> AUDIT["Security Vulnerability Scan (pnpm audit)"]

        LINT & SIZE & TYPECHECK & TESTS & AUDIT --> MERGE_GATE{"All Checks Pass?"}
        MERGE_GATE -- "No" --> BLOCK["Block Merge & Report Violations"]
        MERGE_GATE -- "Yes" --> APPROVE["Allow Merge into Protected Branch"]
    end

    subgraph CD_Pipeline["Continuous Deployment Pipeline (Post-Merge)"]
        APPROVE --> PUSH_MAIN["Merged into 'main'"]
        PUSH_MAIN --> DOCKER_BUILD["Build Immutable Container Image"]
        DOCKER_BUILD --> SCAN["Container Vulnerability Scan (Trivy)"]
        SCAN --> STAGING_DEPLOY["Deploy to Staging Environment"]
        STAGING_DEPLOY --> SMOKE["Run Automated Smoke Tests"]
        SMOKE --> PROD_GATE{"Manual Promotion Sign-Off"}
        PROD_GATE -- "Approved" --> PROD_DEPLOY["Rolling Deploy to Production (Zero Downtime)"]
        PROD_DEPLOY --> HEALTH["Post-Deploy Health Checks (HTTP /healthz)"]
        HEALTH -- "Fails" --> ROLLBACK["Automated Rollback to Previous Image"]
    end
```

---

## 2. Pull Request Quality Gates

Every pull request must pass the automated GitHub Actions workflow defined in `.github/workflows/ci.yml`:

1. **Format & Linting:** `pnpm format:check` and `pnpm lint`. Zero formatting deviations or lint errors allowed.
2. **File Size Enforcement:** `pnpm check-size` executes `scripts/check-file-sizes.js`. If any implementation file exceeds **250 lines of code**, the CI job fails immediately.
3. **Type Checking:** `pnpm typecheck` (`tsc --noEmit`) validates that all types, imports, and exports strictly adhere to TypeScript strict mode.
4. **Unit & Integration Tests:** `pnpm test` executes Vitest across all module test suites.
5. **Security Audit:** `pnpm audit --prod` detects vulnerable dependencies.

---

## 3. Deployment Principles

- **Immutable Artifacts:** Every build generates a versioned Docker image tagged with the git commit SHA. Never overwrite mutable tags like `latest` in production.
- **Zero-Downtime Deployment:** Deployments utilize rolling updates behind a load balancer, replacing containers only after new instances pass `/healthz` checks.
- **Safe Migrations:** Database migrations are run as a pre-deploy release step using backward-compatible DDL.

# CI/CD Pipeline & Pull Request Merge Gates: Automora

## 1. CI/CD Pipeline Architecture Diagram

```mermaid
flowchart TD
    subgraph PR_Pipeline["Pull Request Pipeline (GitHub Actions)"]
        PR_TRIGGER["PR Created / Updated"] --> INSTALL["Install Dependencies (pnpm)"]
        INSTALL --> LINT["Format & ESLint Check"]
        INSTALL --> SIZE["Enforce 250 LOC File Limit (check-size)"]
        INSTALL --> TYPECHECK["TypeScript Strict Compilation (tsc)"]
        INSTALL --> TESTS["Execute Unit & Integration Tests (Vitest + Postgres)"]
        INSTALL --> LINKS["Validate Markdown Links (validate-links.ts)"]
        INSTALL --> AUDIT["Security Vulnerability Scan (pnpm audit)"]

        LINT & SIZE & TYPECHECK & TESTS & LINKS & AUDIT --> MERGE_GATE{"All Quality Gates Pass?"}
        MERGE_GATE -- "No" --> BLOCK["Block Merge & Report Violations"]
        MERGE_GATE -- "Yes" --> APPROVE["Allow Merge into 'main'"]
    end

    subgraph CD_Pipeline["Continuous Deployment Pipeline (Post-Merge to main)"]
        APPROVE --> PUSH_MAIN["Merged into 'main'"]
        PUSH_MAIN --> MIGRATE["Run DB Migrations (Direct Supabase Port 5432)"]
        MIGRATE --> DEPLOY_WORKER["Deploy Backend API to Cloudflare Workers"]
        MIGRATE --> DEPLOY_PAGES["Build & Deploy Frontend to Cloudflare Pages"]
        DEPLOY_WORKER & DEPLOY_PAGES --> SMOKE["Run Automated Smoke Tests"]
        SMOKE --> HEALTH{"Endpoints Healthy?"}
        HEALTH -- "Fails" --> ROLLBACK["Instant Rollback to Previous Deployment ID"]
        HEALTH -- "Success" --> LIVE["Live on Edge (app.automora.io & api.automora.io)"]
    end
```

---

## 2. CI Execution vs. GitHub Enforcement vs. Documented Policy

To ensure total transparency, Automora explicitly distinguishes the three layers of repository control:

| Layer                            | Control Scope            |      Technical Status      | Operating Mechanism                                                                                                                       |
| :------------------------------- | :----------------------- | :------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------- |
| **Layer A: Executing CI Checks** | Automated Quality Gates  |   **ACTIVE & VERIFIED**    | 4 parallel GitHub Actions jobs execute automatically on all pushes and PRs (`.github/workflows/ci.yml`).                                  |
| **Layer B: GitHub Merge Gates**  | Technical API Gatekeeper | **INACTIVE / UNAVAILABLE** | GitHub does **not** technically block merges or direct pushes via branch protection rules (returns HTTP 403 on private GitHub Free tier). |
| **Layer C: Governance Policy**   | Mandatory Process Rules  |    **MANDATORY POLICY**    | Strict organizational rules prohibiting direct pushes to `main`, requiring PR templates, and forbidding merges with failing checks.       |

### 2.1 Automated CI Checks That Execute in GitHub Actions

All pull requests trigger the 4 jobs defined in [.github/workflows/ci.yml](../../.github/workflows/ci.yml):

1. **`Code Quality & Size Governance`**: Runs Prettier (`format:check`), ESLint (`lint`), Markdown link validation (`lint:links`), and source file size enforcement (`check-size`).
2. **`TypeScript Type Check`**: Strict TypeScript compilation (`tsc --noEmit`).
3. **`Unit & Integration Tests`**: Spawns Docker `postgres:16` service container and executes all unit and integration test suites via `pnpm test`.
4. **`Security & Vulnerability Scan`**: Scans dependencies with `pnpm audit`.

---

## 3. Branch Protection Status & Governance Enforcement

### 3.1 Intended Branch Protection Configuration

When the repository is upgraded to GitHub Pro/Team or made public, the following settings will be activated:

- **Require pull request reviews** before merging (minimum 1 approval).
- **Require status checks to pass** before merging (`TypeScript Type Check`, `Security & Vulnerability Scan`, `Unit & Integration Tests`, `Code Quality & Size Governance`).
- **Require branches to be up to date** before merging.
- **Enforce administrator restrictions** (no bypassing).
- **Restrict direct pushes** to `main`.

### 3.2 Current Technical Repository Limitation

Direct inspection via GitHub API (`gh api repos/anwarbuilds1/Automora/branches/main/protection`) confirmed:

```json
{
  "message": "Upgrade to GitHub Pro or make this repository public to enable this feature.",
  "documentation_url": "https://docs.github.com/rest/branches/branch-protection#get-branch-protection",
  "status": "403"
}
```

> [!WARNING]
> **No Technical Direct-Push Gate:**  
> Because branch protection is technically unavailable on this private repository under GitHub Free, **GitHub will not technically reject a direct push to `main` at the API level.**  
> Protection relies entirely on human engineer discipline, AI agent rules ([AGENTS.md](../../AGENTS.md)), and CI execution on PRs. AI agents and contributors are strictly forbidden from executing `git push origin main` directly.

---

## 4. Continuous Deployment Sequence

Following a merge to `main`:

1. **Database Migration:** Executes schema migrations against Supabase primary PostgreSQL port 5432 using administrative credentials in CI runner.
2. **Backend Edge Deployment:** Deploys Express modular monolith to Cloudflare Workers using `wrangler deploy`.
3. **Frontend Edge Deployment:** Builds Vite + React assets and deploys to Cloudflare Pages using `wrangler pages deploy dist`.
4. **Instant Rollback:** If health checks fail, rollback is executed atomically via Cloudflare deployment ID history.

---

## 5. References

- [ADR-0010: Standardized Technology Stack & Serverless Edge Deployment](../10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md)
- [SUPABASE_RLS_VERIFICATION_PLAN.md](../08-security/SUPABASE_RLS_VERIFICATION_PLAN.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [AGENTS.md](../../AGENTS.md)

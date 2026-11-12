# Deployment Strategy & Operations: Automora

## 1. Target Infrastructure Environments

Automora maintains three isolated environments:

- **Development (Local / Preview):** Ephemeral local containers for development and automated PR previews.
- **Staging:** Exact replica of production topology for pre-release validation and reference partner (AZtec) acceptance testing.
- **Production:** Highly available, multi-zone cluster hosting live tenant workloads.

---

## 2. Release Sequence

1. **Pre-Deployment:**
   - Run automated database migration script: `pnpm migration:up`.
   - Validate database schema state.
2. **Container Rolling Update:**
   - Deploy new image instances to Kubernetes / ECS / Nomad cluster.
   - Run health check probes (`GET /healthz/readiness`).
   - Drain connections from old instances gracefully (30-second timeout).
3. **Post-Deployment:**
   - Run synthetic smoke tests asserting login, quote retrieval, and PDF generation.
   - Monitor error rates on Sentry and metrics dashboards.

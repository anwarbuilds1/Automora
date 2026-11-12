# Rollback Procedures: Automora

## 1. Application Container Rollback

If post-deployment smoke tests fail or error rates spike $> 1\%$:

1. **Immediate Traffic Reversion:** Direct the load balancer / reverse proxy back to the previous stable Docker image tag:
   ```bash
   # Example Kubernetes rollback
   kubectl rollout undo deployment/automora-backend
   ```
2. **Graceful Drain:** Allow active requests on the failed deployment to finish or terminate within 15 seconds.

---

## 2. Database Migration Rollback

Because all schema changes adhere to the backward-compatible expand-and-contract pattern:

- The database schema is backward-compatible with both current and previous application versions.
- If a migration must be reverted:
  ```bash
  pnpm migration:down
  ```
- **Caution:** Never run a destructive rollback script that drops columns containing live tenant data without taking a fresh point-in-time snapshot.

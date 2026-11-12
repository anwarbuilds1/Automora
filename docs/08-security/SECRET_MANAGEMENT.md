# Secret Management Standards: Automora

## 1. Secret Classification

| Tier                       | Examples                                                               | Storage & Injection                                                                | Rotation Schedule            |
| :------------------------- | :--------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :--------------------------- |
| **Tier 1: Master Keys**    | Database root credentials, JWT signing keys, TLS private certificates. | Cloud Secret Manager (AWS KMS / Doppler / Vault). Injected at runtime as env vars. | Every 90 Days                |
| **Tier 2: External APIs**  | SendGrid API keys, WhatsApp Business API tokens, S3 access keys.       | Environment variables injected via deployment runner.                              | Every 180 Days               |
| **Tier 3: User Passwords** | User account passwords.                                                | One-way hashed via Argon2id with unique salt. Never reversible.                    | Enforced expiration policies |

---

## 2. Developer & CI Guardrails

1. **`.env` files in `.gitignore`:** Only `.env.example` with sanitized placeholder values is permitted in git.
2. **Pre-Commit Hooks & Secret Scanning:** Gitleaks runs in CI and pre-commit hooks to block commits containing high-entropy tokens, AWS keys, or private PEM files.
3. **Emergency Secret Revocation Runbook:** If a secret is inadvertently committed or compromised, it must be revoked immediately within the cloud provider dashboard and rotated across all environments before squashing or removing the git commit.

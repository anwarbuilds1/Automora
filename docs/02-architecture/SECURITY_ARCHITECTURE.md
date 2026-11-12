# Security Architecture & Threat Model: Automora

## 1. Security Overview & Threat Model (STRIDE)

In an industrial automation platform, commercial confidentiality is paramount. If a competitor gains access to an integrator's bill of materials or supplier discount margins, it compromises the business's commercial viability.

| STRIDE Threat              | Potential Vulnerability                                                               | Automora Architectural Defense                                                                          |
| :------------------------- | :------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------ |
| **Spoofing**               | Attacker impersonates an executive approver to release a low-margin quote.            | Asymmetric JWT validation, cryptographic signature verification, mandatory MFA for executive approvers. |
| **Tampering**              | Sales engineer modifies quotation items or prices after approval is granted.          | Approved quotation revisions are marked immutable in the database; revisions trigger fresh approvals.   |
| **Repudiation**            | Approver denies authorizing an exceptional 10% gross margin discount.                 | Immutable audit log capturing user ID, timestamp, IP, and cryptographic hash of the approved revision.  |
| **Information Disclosure** | User in Organization A accesses customer quotes or BOM costs of Organization B.       | PostgreSQL Row-Level Security (RLS) + TenantContext verification in application controllers.            |
| **Denial of Service**      | Volumetric requests or massive recursive BOM calculations exhausting system memory.   | Rate limiting (100 req/min/IP), strict file upload limits, and bounded BOM tree depth (max 5 levels).   |
| **Elevation of Privilege** | Standard sales engineer invokes an API endpoint to grant themselves `ORG_ADMIN` role. | Server-side RBAC guards verifying permissions against verified claims; client claims ignored.           |

---

## 2. Cryptographic Controls & Key Management

1. **Data in Transit:** TLS 1.3 enforced for all inbound HTTPS connections. HSTS enabled.
2. **Data at Rest:** Sensitive columns (e.g. supplier API tokens, customer credentials) encrypted using AES-256-GCM.
3. **Secret Isolation:** Environment variables containing database passwords, JWT private keys, and third-party secrets are injected via cloud secret managers (e.g., Doppler, AWS Secrets Manager). Never committed to git.

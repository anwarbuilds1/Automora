# Security Policies & Governance: Automora

## 1. Information Security Standard

Automora aligns with the ISO/IEC 27001 standard and the SOC 2 Type II trust security principles (Security, Availability, Confidentiality).

---

## 2. Mandatory Enterprise Security Policies

1. **Tenant Separation Policy:** Every query must enforce the tenant context. Cross-tenant leakage is a Severity 1 incident requiring executive notification.
2. **Access Control Policy:** Principle of Least Privilege (PoLP) enforced across all roles and system components.
3. **Secret Isolation Policy:** Hardcoding secrets, API tokens, passwords, or private keys in source code is strictly prohibited and monitored via automated scanners.
4. **Data Protection Policy:** Customer quotation data, engineering BOMs, and commercial margins must be encrypted in transit (TLS 1.3) and at rest (AES-256).
5. **Change Governance Policy:** All code changes must pass automated linting, type-checking, 250 LOC size validation, and peer review before deployment.

# Security Policy: Automora

## 1. Overview & Commitment

Automora is an enterprise B2B SaaS operating system for industrial automation businesses. Our platform handles sensitive commercial quotes, bill of materials (BOM), profit margins, customer engineering specifications, and multi-tenant operational records. We treat security, confidentiality, and data isolation as top-tier engineering invariants.

---

## 2. Supported Versions

Security updates and patches are actively provided for the following versions:

| Version                           | Supported          | Notes                                      |
| :-------------------------------- | :----------------- | :----------------------------------------- |
| `0.1.x` (Pre-alpha / Development) | :white_check_mark: | Current active development branch (`main`) |
| `< 0.1.0`                         | :x:                | Prototype and exploratory snapshots        |

---

## 3. Reporting a Vulnerability

We request that you privately disclose potential vulnerabilities rather than creating public GitHub issues.

### 3.1 Contact Channel

- **Email:** `security@automora.io`
- **PGP Key:** Available upon request or via our public security directory.
- **Subject:** `[VULNERABILITY REPORT] <Component/Module> - <Brief Description>`

### 3.2 Information to Include

To expedite remediation, please provide:

1. Detailed description of the vulnerability.
2. Affected module(s) (e.g., `quotations`, `crm`, `auth`, `multi-tenancy`).
3. Step-by-step reproduction instructions or a minimal Proof of Concept (PoC).
4. Potential business impact (e.g., cross-tenant data leak, unauthenticated approval bypass).
5. Any proposed remediation steps or code diffs.

---

## 4. Response Timeline & Disclosure Process

We adhere to coordinated vulnerability disclosure:

- **Initial Acknowledgment:** Within 24 business hours.
- **Triage & Severity Assessment:** Within 72 business hours.
- **Fix & Patch Development:** Prioritized based on severity (Critical: < 7 days, High: < 14 days).
- **Public Disclosure:** Following mutual agreement and after production verification.

---

## 5. Enterprise Security Invariants

All contributors and AI coding agents must uphold the following core security invariants:

1. **Tenant Isolation:** Every query must enforce the tenant context (`organization_id`). Cross-tenant data leakage is considered a Severity 1 defect.
2. **Approval Immutability:** Quotations requiring approval cannot be dispatched, modified, or transitioned without cryptographically verifiable authorized signatures.
3. **No Committed Secrets:** API keys, database credentials, JWT secrets, and third-party tokens must never be committed to git. Automated secret scanning runs on every commit and PR.
4. **Least Privilege:** Internal module APIs must only expose necessary operations; database users must operate under least privilege.

# Security Verification Checklist: Automora

Use this checklist before releasing features or promoting builds to production:

## 1. Authentication & Session Security

- [ ] Passwords hashed with Argon2id using unique salts.
- [ ] JWT tokens signed with secure keys and short-lived expiration (15m).
- [ ] Refresh tokens stored in HttpOnly, Secure, SameSite cookies.
- [ ] Brute-force rate limiting active on login endpoints (max 5 failed attempts / 15m).

## 2. Multi-Tenancy & Data Protection

- [ ] Every database query enforces `organization_id`.
- [ ] PostgreSQL Row-Level Security (RLS) enabled on all tenant tables.
- [ ] Test asserting cross-tenant data access failure is executed and passing.
- [ ] No tenant IDs or customer pricing logged in plaintext.

## 3. Commercial & Approval Invariants

- [ ] Quotes requiring approval cannot be dispatched to clients.
- [ ] Approved quotation revisions are immutable.
- [ ] Financial calculations performed on server with fixed precision.
- [ ] Digital audit trail entry created for every approval decision.

## 4. Code & Infrastructure Hygiene

- [ ] Zero secrets, API keys, or database credentials committed to git.
- [ ] Automated dependency vulnerability scan (`pnpm audit`) passes.
- [ ] 250 LOC source file size governance passes (`pnpm check-size`).
- [ ] HTTP response headers include secure defaults (`HSTS`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`).

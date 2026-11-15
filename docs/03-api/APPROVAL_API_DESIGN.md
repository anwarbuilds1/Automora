# Approval Matrix Engine: REST API Design & Contracts

**Document ID:** `docs/03-api/APPROVAL_API_DESIGN.md`  
**Phase:** Phase 4 Step 1 (Architecture & Domain Design — Corrected Revision)  
**Status:** PROPOSED API SPECIFICATION  
**Author:** AI Coding Agent (Automora Software Architecture)  
**Target Module:** `@/modules/approvals`  
**Related Documents:**

- [`PHASE_4_FINAL_SECURITY_CONTRACT.md`](../audits/PHASE_4_FINAL_SECURITY_CONTRACT.md)
- [`APPROVAL_DOMAIN_DESIGN.md`](../04-domain/APPROVAL_DOMAIN_DESIGN.md)
- [`APPROVAL_SECURITY_MODEL.md`](../08-security/APPROVAL_SECURITY_MODEL.md)
- [`PHASE_4_IMPLEMENTATION_PLAN.md`](../audits/PHASE_4_IMPLEMENTATION_PLAN.md)

---

## 1. Executive Summary

This document specifies the RESTful HTTP endpoints, Zod validation schemas, RBAC permissions, idempotency controls, and error codes for `@/modules/approvals`.

All endpoints adhere to Automora's API conventions:

- Route prefix: `/api/v1/`
- JSON payloads with `camelCase` in application memory and standard REST conventions.
- Standard envelope response: `{ "success": true, "data": { ... } }`
- Standard error response: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`

---

## 2. Ingress Identity & Trusted Actor Binding

In compliance with **CRIT-03 (Trusted Actor Identity Binding)**:

- **No Client Actor Spoofing:** Controllers **never accept** `actorId`, `userId`, `submittedBy`, or `role` from HTTP request bodies, URL parameters, or headers.
- **JWT Context Derivation:** The authenticated user identity is derived strictly from `req.user.id` and `req.user.organizationId`, populated by the verified RS256/Ed25519 JWT middleware.
- **Strict Zod Schemas:** All DTO schemas enforce `.strict()`. Any client request sending unexpected identity keys is rejected with `400 Bad Request`.

---

## 3. Idempotency Controls (`Idempotency-Key`)

To eliminate duplicate decisions or double submissions caused by network retries or double clicks:

- All mutating endpoints (`/submit`, `/decide`, `/activate`, `/reassign`) support the standard `Idempotency-Key: <UUID>` header.
- The platform caches idempotency keys in Redis/PostgreSQL for 24 hours. A replayed request returns the exact cached response without re-executing domain transactions.

---

## 4. Endpoint Specifications

### 4.1 Policy Administration

#### `POST /api/v1/approval-policies`

Creates a new approval policy container.

- **Permission:** `approval:policy_manage`
- **Request Body (Zod):**
  ```typescript
  export const CreateApprovalPolicySchema = z
    .object({
      name: z.string().min(3).max(255),
      description: z.string().max(1000).optional(),
      isDefault: z.boolean().default(false),
    })
    .strict();
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "data": {
      "id": "c1f72a5b-9d48-40cf-a279-d39b81bca6f2",
      "name": "Standard Automation Policy",
      "description": "Standard margin & discount tiers",
      "isDefault": true,
      "status": "ACTIVE",
      "currentVersionNumber": 1,
      "createdAt": "2026-11-14T23:30:00Z"
    }
  }
  ```

#### `POST /api/v1/approval-policies/:id/versions/:ver/activate`

Activates a draft policy version. Freezes rule configuration into an immutable snapshot.

- **Permission:** `approval:policy_manage`
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "policyId": "c1f72a5b-9d48-40cf-a279-d39b81bca6f2",
      "versionNumber": 2,
      "status": "ACTIVE",
      "isActive": true,
      "activatedAt": "2026-11-14T23:35:00Z"
    }
  }
  ```

---

### 4.2 Workflow Execution & Review

#### `POST /api/v1/quotations/:id/versions/:ver/approvals/submit`

Submits a quotation version for policy evaluation and initiates an approval workflow.

- **Permission:** `quotation:submit_approval`
- **Headers:** `Idempotency-Key: <UUID>`
- **Request Body:** Empty object `{}` (All parameters derived from quotation snapshot).
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "data": {
      "approvalRequestId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "quotationVersionId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
      "status": "IN_PROGRESS",
      "policyVersionId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "contentDigest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "currentStageIndex": 1,
      "stages": [
        {
          "id": "e8a1f2b3-c4d5-4e6f-8a9b-0c1d2e3f4a5b",
          "stageOrder": 1,
          "name": "Area Sales Manager Sign-off",
          "status": "IN_PROGRESS",
          "quorumRule": "ANY_APPROVER",
          "slaDeadline": "2026-11-15T23:30:00Z",
          "assignees": [{ "userId": "user-sales-mgr-1", "name": "Jane Doe" }]
        }
      ]
    }
  }
  ```

#### `POST /api/v1/approvals/requests/:reqId/stages/:stgId/decide`

Records an approver decision on an active stage instance.

- **Permission:** `approval:decide`
- **Headers:** `Idempotency-Key: <UUID>`
- **Request Body (Zod):**
  ```typescript
  export const RecordDecisionDtoSchema = z
    .object({
      outcome: z.enum(['APPROVED', 'REJECTED', 'REVISION_REQUIRED']),
      comments: z.string().max(2000).optional(),
      onBehalfOfUserId: z.string().uuid().optional(), // Must have active delegation
    })
    .strict();
  ```
- **Backend Decision Ingestion Flow (CRIT-02):**
  Upon receiving this request, `automora-api-svc`:
  1. Validates the caller's JWT bearer token, extracting `sub` (actor user ID), `org` (tenant ID), `jti` (token ID), and computes the SHA-256 hash of the bearer token signature.
  2. Constructs an **Authenticated Decision Command Envelope** containing these cryptographic claims.
  3. Dispatches the envelope over mTLS to the isolated `automora-finalizer-svc`.
  4. The Finalizer executes the decision insert into `approval_decision_records` using its privileged `automora_approval_finalizer` database credentials, guaranteeing complete decision origin provenance.
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "decisionId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
      "stageStatus": "APPROVED",
      "requestStatus": "IN_PROGRESS",
      "recordedAt": "2026-11-14T23:45:00Z"
    }
  }
  ```

---

## 5. Standard Error Codes

| HTTP Status | Error Code                        | Description                                                           |
| :---------: | :-------------------------------- | :-------------------------------------------------------------------- |
|    `400`    | `INVALID_INPUT`                   | Zod schema validation failed or unknown field supplied.               |
|    `403`    | `SEGREGATION_OF_DUTIES_VIOLATION` | Submitter attempted to approve their own quotation.                   |
|    `403`    | `UNAUTHORIZED_STAGE_APPROVER`     | Caller is not an assigned reviewer or active delegate for this stage. |
|    `404`    | `RESOURCE_NOT_FOUND`              | Approval request, stage, or quotation version not found.              |
|    `409`    | `WORKFLOW_STATE_CONFLICT`         | Stage is not open for decisions or quotation version already locked.  |
|    `422`    | `NO_MATCHING_POLICY_RULE`         | Quotation matched zero policy rules and no default stage exists.      |
|    `422`    | `CONTENT_DIGEST_MISMATCH`         | Quotation content changed after submission digest was calculated.     |

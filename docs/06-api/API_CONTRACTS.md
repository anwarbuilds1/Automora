# Core API Contracts & Schemas: Automora

## 1. Quotation Revision Submission Contract

### Endpoint

`POST /api/v1/quotations/:quotationId/revisions/:revisionNumber/submit`

### Request Headers

```http
Authorization: Bearer <jwt>
X-Tenant-ID: 550e8400-e29b-41d4-a716-446655440000
Idempotency-Key: a1b2c3d4-e5f6-7890-abcd-ef1234567890
Content-Type: application/json
```

### Request Body

```json
{
  "submissionNotes": "Special 5% project discount applied per customer tender negotiation.",
  "expeditedReviewRequested": false
}
```

### Response (HTTP 200 OK)

```json
{
  "data": {
    "quotationId": "az-q-2026-0042",
    "revisionNumber": 1,
    "status": "UNDER_REVIEW",
    "financialSummary": {
      "currency": "USD",
      "totalHardwareCost": 34500.0,
      "totalLaborCost": 12000.0,
      "totalCost": 46500.0,
      "sellingPrice": 56000.0,
      "grossMarginPercent": 16.96
    },
    "approvalWorkflow": {
      "requiresApproval": true,
      "triggeredTiers": ["LEVEL_2_DIRECTOR"],
      "pendingApprovers": [
        {
          "userId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
          "name": "Rajesh Kumar",
          "role": "MANAGING_DIRECTOR"
        }
      ]
    },
    "submittedAt": "2026-11-12T14:50:00Z"
  }
}
```

---

## 2. Quotation Approval Decision Contract

### Endpoint

`POST /api/v1/quotations/:quotationId/revisions/:revisionNumber/approve`

### Request Body

```json
{
  "decision": "APPROVE",
  "comments": "Approved given strategic customer relationship and guaranteed AMC agreement.",
  "signatureConfirmation": true
}
```

### Response (HTTP 200 OK)

```json
{
  "data": {
    "quotationId": "az-q-2026-0042",
    "revisionNumber": 1,
    "status": "APPROVED",
    "approvalStatus": "FULLY_APPROVED",
    "approvedAt": "2026-11-12T15:10:00Z",
    "decidedBy": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "pdfDownloadUrl": "/api/v1/quotations/az-q-2026-0042/revisions/1/pdf"
  }
}
```

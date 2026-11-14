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

---

## 3. CRM Contracts (Phase 2A)

### 3.1 Customer Creation Contract

#### Endpoint

`POST /api/v1/crm/customers`

#### Request Body

```json
{
  "name": "Siemens Industrial Automation Ltd",
  "code": "SIEM-001",
  "customerType": "OEM",
  "industry": "AUTOMOTIVE",
  "gstin": "27AAACS1234A1Z1",
  "pan": "AAACS1234A",
  "billingAddress": {
    "street": "100 Factory Rd",
    "city": "Pune",
    "state": "Maharashtra",
    "postalCode": "411001",
    "country": "India"
  },
  "shippingAddress": {
    "street": "Plant 4, MIDC Bhosari",
    "city": "Pune",
    "state": "Maharashtra",
    "postalCode": "411026",
    "country": "India"
  },
  "notes": "Strategic OEM client for Siemens S7-1500 integration"
}
```

#### Response (HTTP 200 OK)

```json
{
  "success": true,
  "data": {
    "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "organizationId": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Siemens Industrial Automation Ltd",
    "code": "SIEM-001",
    "customerType": "OEM",
    "status": "ACTIVE",
    "createdAt": "2026-11-12T16:00:00.000Z"
  }
}
```

### 3.2 Lead Creation Contract

#### Endpoint

`POST /api/v1/crm/leads`

#### Request Body

```json
{
  "title": "PLC Modernization for Line 3",
  "source": "WEBSITE",
  "customerId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "priority": "HIGH",
  "estimatedValue": 45000.0,
  "currency": "USD",
  "assignedTo": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "nextFollowUpAt": "2026-11-15T10:00:00.000Z"
}
```

#### Response (HTTP 200 OK)

```json
{
  "success": true,
  "data": {
    "id": "e3b0c442-98fc-1c14-9afbf4c8996fb924",
    "organizationId": "550e8400-e29b-41d4-a716-446655440000",
    "title": "PLC Modernization for Line 3",
    "source": "WEBSITE",
    "status": "NEW",
    "priority": "HIGH",
    "estimatedValue": 45000.0,
    "currency": "USD",
    "assignedTo": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "createdAt": "2026-11-12T16:05:00.000Z"
  }
}
```

### 3.3 Lead State Transition Contract

#### Endpoint

`POST /api/v1/crm/leads/:id/transition`

#### Request Body (Transition to DISQUALIFIED)

```json
{
  "status": "DISQUALIFIED",
  "lostReason": "Price point rejected; opted for low-cost grey market alternative"
}
```

#### Response (HTTP 200 OK)

```json
{
  "success": true,
  "data": {
    "id": "e3b0c442-98fc-1c14-9afbf4c8996fb924",
    "status": "DISQUALIFIED",
    "lostReason": "Price point rejected; opted for low-cost grey market alternative",
    "disqualifiedAt": "2026-11-12T16:10:00.000Z"
  }
}
```

---

## 4. Technical Enquiry Contracts (Phase 2B)

### 4.1 Create Technical Enquiry Contract

#### Endpoint

`POST /api/v1/enquiries`

#### Request Body

```json
{
  "customerId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "contactId": "c3d4e5f6-7890-1234-bcde-f12345678901",
  "leadId": "e3b0c442-98fc-1c14-9afbf4c8996fb924",
  "title": "SCADA & PLC Migration for Automotive Line 4",
  "applicationType": "SCADA_MIGRATION",
  "priority": "HIGH",
  "plantSiteInfo": {
    "plantName": "Detroit Assembly Plant",
    "ambientTemperature": "35C max",
    "hazardousAreaZone": "Zone 2"
  }
}
```

#### Response (HTTP 200 OK)

```json
{
  "success": true,
  "data": {
    "id": "7b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "organizationId": "550e8400-e29b-41d4-a716-446655440000",
    "enquiryNumber": "ENQ-2026-0089",
    "customerId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "status": "RECEIVED",
    "priority": "HIGH",
    "createdAt": "2026-11-12T18:00:00.000Z"
  }
}
```

### 4.2 Submit Technical Review Outcome Contract

#### Endpoint

`POST /api/v1/enquiries/:id/reviews/:reviewId/outcome`

#### Request Body

```json
{
  "reviewStatus": "ACCEPTED",
  "feasibilityAssessment": "FEASIBLE",
  "outcome": "ACCEPTED",
  "technicalObservations": "Architecture is standard Rockwell GuardLogix. Verified I/O count and Ethernet/IP bandwidth.",
  "missingInformation": null
}
```

#### Response (HTTP 200 OK)

```json
{
  "success": true,
  "data": {
    "id": "8c2deb4d-4b7d-4bad-9bdd-3b0d7b3dcb7e",
    "enquiryId": "7b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "reviewStatus": "ACCEPTED",
    "outcome": "ACCEPTED",
    "feasibilityAssessment": "FEASIBLE"
  }
}
```

# Quotation Module API Design & Specification: Automora (Phase 3)

## 1. Overview & Protocol Standards

The **Quotation Engine API** provides RESTful endpoints under the prefix `/api/v1/quotations`.

All endpoints adhere to Automora's core engineering protocol:

- **Authentication:** Mandatory HTTP `Authorization: Bearer <jwt>`.
- **Tenant Context:** Handled via transaction-scoped tenant resolution (`app.current_tenant_id`).
- **Encapsulation:** Requests map to typed Zod schemas. Responses return structured payloads `{ success: true, data: ... }`.
- **Projection Guards:** Users without `quotation:read_cost_margin` receive masked DTOs with internal costs, supplier IDs, and gross margins redacted at query time.

---

## 2. API Endpoint Matrix

| Method   | Path                                                        | Required Capability         | Description                                                       |
| :------- | :---------------------------------------------------------- | :-------------------------- | :---------------------------------------------------------------- |
| `POST`   | `/api/v1/quotations`                                        | `quotation:create`          | Initialize quotation container & Rev 0                            |
| `POST`   | `/api/v1/quotations/from-enquiry`                           | `quotation:create`          | Initialize quotation from `QUOTATION_READY` enquiry               |
| `GET`    | `/api/v1/quotations`                                        | `quotation:read_commercial` | List quotations with filtering & pagination                       |
| `GET`    | `/api/v1/quotations/:id`                                    | `quotation:read_commercial` | Retrieve quotation container & active version summary             |
| `GET`    | `/api/v1/quotations/:id/versions/:ver`                      | `quotation:read_commercial` | Retrieve specific version, BOM schedule, and cost summary         |
| `POST`   | `/api/v1/quotations/:id/versions`                           | `quotation:create_revision` | Branch new revision (`Rev N+1`) with mandatory change reason      |
| `POST`   | `/api/v1/quotations/:id/versions/:ver/items`                | `quotation:update_draft`    | Add line item (Product, Service, or Custom) to draft              |
| `PATCH`  | `/api/v1/quotations/:id/versions/:ver/items/:itemId`        | `quotation:update_draft`    | Update item quantity, unit price, tax, or line discount           |
| `DELETE` | `/api/v1/quotations/:id/versions/:ver/items/:itemId`        | `quotation:update_draft`    | Delete line item from draft                                       |
| `POST`   | `/api/v1/quotations/:id/versions/:ver/recalculate`          | `quotation:update_draft`    | Live preview calculation of cost sheet, margins, and taxes        |
| `GET`    | `/api/v1/quotations/:id/diff`                               | `quotation:read_commercial` | Compare any two revisions (`fromVersion`, `toVersion`)            |
| `POST`   | `/api/v1/quotations/:id/versions/:ver/submit`               | `quotation:submit_approval` | Submit revision for multi-level commercial approval               |
| `POST`   | `/api/v1/quotations/:id/versions/:ver/apply-approval-proof` | `quotation:submit_approval` | Attach signed `ApprovalProof` from Approvals module to transition |
| `POST`   | `/api/v1/quotations/:id/versions/:ver/documents`            | `quotation:read_commercial` | Generate PDF (Technical, Commercial, or Combined)                 |
| `POST`   | `/api/v1/quotations/:id/versions/:ver/dispatch`             | `quotation:dispatch`        | Release approved quotation PDF to customer (`SENT`)               |

---

## 3. Detailed Request & Response Contracts

### 3.1 Create Quotation from Enquiry

`POST /api/v1/quotations/from-enquiry`

#### Request Body

```json
{
  "enquiryId": "7b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "quotationNumber": "AZ-Q-2026-0042",
  "currency": "USD",
  "targetGrossMarginPercent": 25.0,
  "pricingMode": "MARGIN_DRIVEN",
  "taxTreatment": "EXCLUSIVE",
  "validityDays": 30
}
```

#### Response (HTTP 201 Created)

```json
{
  "success": true,
  "data": {
    "quotationId": "4a1deb4d-1b7d-4bad-9bdd-1b0d7b3dcb1a",
    "quotationNumber": "AZ-Q-2026-0042",
    "customerId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "enquiryId": "7b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "activeVersion": {
      "versionId": "5b2deb4d-2b7d-4bad-9bdd-2b0d7b3dcb2b",
      "versionNumber": 0,
      "status": "DRAFT",
      "currency": "USD",
      "createdAt": "2026-11-13T00:30:00.000Z"
    }
  }
}
```

---

### 3.2 Add Line Item to Draft Revision

`POST /api/v1/quotations/:id/versions/:ver/items`

#### Request Body

```json
{
  "itemGroup": "Main PLC Panel",
  "itemType": "PRODUCT",
  "catalogProductId": "8c2deb4d-4b7d-4bad-9bdd-3b0d7b3dcb7e",
  "parentItemId": null,
  "assemblyPricingMode": "NONE",
  "partNumber": "6ES7516-3AN02-0AB0",
  "description": "Siemens SIMATIC S7-1500 CPU 1516-3 PN/DP",
  "technicalTag": "PLC-CPU-01",
  "quantity": "2.000",
  "unitOfMeasure": "EA",
  "unitCost": "2975.00",
  "targetGrossMarginPercent": 30.0,
  "lineDiscountPercent": 0,
  "discountEligibility": "ELIGIBLE",
  "taxCode": "HSN_8537",
  "taxRatePercent": 18.0,
  "isTaxExempt": false,
  "isOptional": false
}
```

#### Response (HTTP 201 Created)

```json
{
  "success": true,
  "data": {
    "lineItemId": "9d3deb4d-5b7d-4bad-9bdd-4b0d7b3dcb8f",
    "partNumber": "6ES7516-3AN02-0AB0",
    "quantity": "2.000",
    "unitSellingPrice": "4250.00",
    "lineTotalSellingPrice": "8500.00",
    "lineTaxAmount": "1530.00",
    "isOptional": false
  }
}
```

---

### 3.3 Recalculate Revision & Segregated Financial Rollup

`POST /api/v1/quotations/:id/versions/:ver/recalculate`

#### Response (HTTP 200 OK)

```json
{
  "success": true,
  "data": {
    "versionId": "5b2deb4d-2b7d-4bad-9bdd-2b0d7b3dcb2b",
    "versionNumber": 0,
    "status": "DRAFT",
    "currency": "USD",
    "financialSummary": {
      "baseSubtotal": "125400.00",
      "projectDiscountAmount": "4389.00",
      "baseNetSellingPrice": "121011.00",
      "outboundFreight": "2500.00",
      "baseTaxableAmount": "123511.00",
      "baseTaxes": "22231.98",
      "baseGrandTotal": "145742.98",
      "optionalItemsSubtotal": "8400.00",
      "optionalItemsTaxes": "1512.00",
      "optionalGrandTotal": "9912.00",
      "combinedIndicativeTotal": "155654.98"
    },
    "profitability": {
      "trueGrossProfit": "30211.00",
      "trueGrossMarginPercent": "24.96",
      "trueMarkupPercent": "33.27"
    }
  }
}
```

---

### 3.4 Apply Approval Proof Endpoint

`POST /api/v1/quotations/:id/versions/:ver/apply-approval-proof`

#### Request Body

```json
{
  "approvalProof": {
    "proofId": "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
    "organizationId": "3b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "quotationId": "4a1deb4d-1b7d-4bad-9bdd-1b0d7b3dcb1a",
    "versionId": "5b2deb4d-2b7d-4bad-9bdd-2b0d7b3dcb2b",
    "versionNumber": 0,
    "contentDigest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "approvalPolicyVersion": "pol-v2.1",
    "requiredStages": ["SALES_MANAGER_FLOOR", "EXECUTIVE_MARGIN"],
    "approvers": [
      {
        "membershipId": "mem-01",
        "role": "SALES_MANAGER",
        "stage": "SALES_MANAGER_FLOOR",
        "action": "APPROVED",
        "approvedAt": "2026-11-13T00:32:00.000Z"
      }
    ],
    "submittedAt": "2026-11-13T00:31:00.000Z",
    "finalApprovedAt": "2026-11-13T00:32:00.000Z",
    "finalOutcome": "APPROVED",
    "keyId": "key-2026-q4-primary",
    "signature": "hmac_signature_hex_string"
  }
}
```

#### Response (HTTP 200 OK)

```json
{
  "success": true,
  "data": {
    "versionId": "5b2deb4d-2b7d-4bad-9bdd-2b0d7b3dcb2b",
    "versionNumber": 0,
    "status": "APPROVED",
    "approvedAt": "2026-11-13T00:32:00.000Z"
  }
}
```

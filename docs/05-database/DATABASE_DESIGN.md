# Database Design & Architecture: Automora

## 1. Relational Database Selection: PostgreSQL 16+

Automora selects **PostgreSQL 16+** as its primary relational datastore.

### Rationale

1. **ACID Transactional Guarantees:** Essential for quotation approvals, revision branching, and order reconciliation where partial writes cannot be tolerated.
2. **Row-Level Security (RLS):** Kernel-level enforcement of multi-tenant isolation with `FORCE ROW LEVEL SECURITY`, preventing cross-tenant data bleed.
3. **Hybrid Relational & JSONB:** Relational tables for rigid entities (Quotes, Organizations, Users) combined with JSONB for dynamic technical specs, custom attributes, and flexible BOM line item metadata.
4. **Rich Indexing:** Support for B-tree, Partial indexes, GIN indexes (for JSONB searches), and GiST.

---

## 2. Implemented Schema (Phase 1: Multi-Tenancy & Identity)

The following tables are fully migrated, active, and verified in `automora_dev` and `automora_test` via migration `001_create_tenancy_and_auth_schema.sql`:

### 2.1 `organizations` (Root Tenant Entity)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `name VARCHAR(255) NOT NULL`
  - `slug VARCHAR(100) NOT NULL UNIQUE`
  - `currency VARCHAR(3) NOT NULL DEFAULT 'USD'`
  - `status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE'`
  - `settings JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).
- **Policies:**
  - `org_insert_policy`: `FOR INSERT WITH CHECK (true)`
  - `org_select_policy`: `FOR SELECT USING (id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`
  - `org_update_policy`: `FOR UPDATE USING (id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`
  - `org_delete_policy`: `FOR DELETE USING (id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`

### 2.2 `users` (Global Platform Identities)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `email VARCHAR(255) NOT NULL UNIQUE`
  - `password_hash VARCHAR(255) NOT NULL` (Bcrypt, 10 rounds minimum)
  - `first_name VARCHAR(100) NOT NULL`
  - `last_name VARCHAR(100) NOT NULL`
  - `is_active BOOLEAN NOT NULL DEFAULT true`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Note:** Users are global SaaS identities. A user can belong to multiple organizations via `organization_memberships`.

### 2.3 `organization_memberships` (User-to-Tenant Binding)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`
  - `status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE'` (`ACTIVE`, `INVITED`, `SUSPENDED`)
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Constraints:** `UNIQUE (organization_id, user_id)`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).
- **Policy:** `memberships_tenant_isolation`: `FOR ALL USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`

### 2.4 `permissions` (System Capabilities Catalog)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `code VARCHAR(100) NOT NULL UNIQUE`
  - `name VARCHAR(150) NOT NULL`
  - `description TEXT`
  - `category VARCHAR(50) NOT NULL` (`ORGANIZATION`, `MEMBERSHIP`, `AUDIT`, etc.)
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`

### 2.5 `roles` (Hybrid Global System & Tenant Custom Roles)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE` (NULL for global system roles)
  - `code VARCHAR(100) NOT NULL`
  - `name VARCHAR(150) NOT NULL`
  - `description TEXT`
  - `is_system BOOLEAN NOT NULL DEFAULT false`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Constraints:** Unique index on `(code, COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'))`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).
- **Policies:** Allows reading system roles (`organization_id IS NULL`) plus tenant-scoped custom roles.

### 2.6 `role_permissions` (Role Capability Mapping)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE`
  - `permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Constraints:** `UNIQUE (role_id, permission_id)`

### 2.7 `membership_roles` (Member Role Assignments)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `membership_id UUID NOT NULL REFERENCES organization_memberships(id) ON DELETE CASCADE`
  - `role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Constraints:** `UNIQUE (membership_id, role_id)`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

---

## 3. Implemented Schema (Phase 2A: CRM Foundation)

The following tables are fully migrated, active, and verified in `automora_dev` and `automora_test` via migration `004_create_crm_schema.sql`:

### 3.1 `customers` (Industrial Client Accounts)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `name VARCHAR(255) NOT NULL`
  - `code VARCHAR(50)` (customer code, unique per tenant)
  - `customer_type VARCHAR(50) NOT NULL DEFAULT 'PROSPECT'` (`PROSPECT`, `END_USER`, `OEM`, `SYSTEM_INTEGRATOR`, `DISTRIBUTOR`)
  - `industry VARCHAR(100)`
  - `gstin VARCHAR(50)`
  - `pan VARCHAR(50)`
  - `billing_address JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE'` (`ACTIVE`, `INACTIVE`, `BLOCKED`, `ARCHIVED`)
  - `notes TEXT`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `deleted_at TIMESTAMPTZ` (soft delete)
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).
- **Policy:** `customers_tenant_isolation`: `FOR ALL USING (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) WITH CHECK (organization_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`

### 3.2 `customer_contacts` (Account Individuals)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE`
  - `first_name VARCHAR(100) NOT NULL`
  - `last_name VARCHAR(100) NOT NULL`
  - `designation VARCHAR(100)`
  - `department VARCHAR(100)`
  - `email VARCHAR(255)`
  - `phone VARCHAR(50)`
  - `mobile VARCHAR(50)`
  - `is_primary BOOLEAN NOT NULL DEFAULT false`
  - `status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE'`
  - `notes TEXT`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `deleted_at TIMESTAMPTZ`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

### 3.3 `leads` (Sales Inquiries / Opportunities)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `title VARCHAR(255) NOT NULL`
  - `source VARCHAR(100) NOT NULL DEFAULT 'MANUAL'` (`MANUAL`, `WEBSITE`, `EMAIL`, `EXHIBITION`, `REFERRAL`, `PARTNER`, `COLD_OUTREACH`)
  - `customer_id UUID REFERENCES customers(id) ON DELETE SET NULL`
  - `contact_id UUID REFERENCES customer_contacts(id) ON DELETE SET NULL`
  - `company_name VARCHAR(255)`
  - `contact_name VARCHAR(255)`
  - `contact_email VARCHAR(255)`
  - `contact_phone VARCHAR(50)`
  - `description TEXT`
  - `requirements TEXT`
  - `assigned_to UUID REFERENCES organization_memberships(id) ON DELETE SET NULL`
  - `priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM'` (`LOW`, `MEDIUM`, `HIGH`, `URGENT`)
  - `status VARCHAR(50) NOT NULL DEFAULT 'NEW'` (`NEW`, `CONTACTED`, `NURTURING`, `QUALIFIED`, `DISQUALIFIED`, `CONVERTED`)
  - `estimated_value NUMERIC(15,2)`
  - `currency VARCHAR(3) NOT NULL DEFAULT 'USD'`
  - `next_follow_up_at TIMESTAMPTZ`
  - `lost_reason TEXT`
  - `disqualified_at TIMESTAMPTZ`
  - `converted_at TIMESTAMPTZ`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `deleted_at TIMESTAMPTZ`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

### 3.4 `lead_follow_ups` (Sales Tasks & Follow-ups)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE`
  - `scheduled_at TIMESTAMPTZ NOT NULL`
  - `assigned_to UUID REFERENCES organization_memberships(id) ON DELETE SET NULL`
  - `follow_up_type VARCHAR(50) NOT NULL DEFAULT 'CALL'` (`CALL`, `EMAIL`, `IN_PERSON_MEETING`, `ONLINE_MEETING`, `SITE_VISIT`)
  - `notes TEXT`
  - `outcome TEXT`
  - `status VARCHAR(50) NOT NULL DEFAULT 'PENDING'` (`PENDING`, `COMPLETED`, `CANCELLED`, `OVERDUE`)
  - `completed_at TIMESTAMPTZ`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

### 3.5 `crm_activities` (Immutable Timeline)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `entity_type VARCHAR(50) NOT NULL` (`CUSTOMER`, `CONTACT`, `LEAD`, `FOLLOW_UP`)
  - `entity_id UUID NOT NULL`
  - `actor_id UUID REFERENCES users(id) ON DELETE SET NULL`
  - `activity_type VARCHAR(100) NOT NULL`
  - `description TEXT NOT NULL`
  - `metadata JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

---

## 4. Implemented Schema (Phase 2B: Technical Enquiry Management Foundation)

The following tables are fully migrated, active, and verified in `automora_dev` and `automora_test` via migration `005_create_enquiry_schema.sql`:

### 4.1 `enquiries` (Technical RFQs / Enquiries)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `enquiry_number VARCHAR(100) NOT NULL` (Unique per tenant)
  - `customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT` (Referential protection against cascade wipes)
  - `contact_id UUID REFERENCES customer_contacts(id) ON DELETE RESTRICT`
  - `lead_id UUID REFERENCES leads(id) ON DELETE SET NULL`
  - `source VARCHAR(50) NOT NULL DEFAULT 'DIRECT'`
  - `title VARCHAR(255) NOT NULL`
  - `description TEXT`
  - `application_type VARCHAR(100)`
  - `plant_site_info JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM'` (`LOW`, `MEDIUM`, `HIGH`, `URGENT`)
  - `received_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `required_delivery_date TIMESTAMPTZ`
  - `sales_owner_id UUID REFERENCES organization_memberships(id) ON DELETE SET NULL`
  - `technical_reviewer_id UUID REFERENCES organization_memberships(id) ON DELETE SET NULL`
  - `status VARCHAR(50) NOT NULL DEFAULT 'RECEIVED'` (`RECEIVED`, `UNDER_REVIEW`, `CLARIFICATION_REQUIRED`, `TECHNICALLY_ACCEPTED`, `TECHNICALLY_REJECTED`, `ON_HOLD`, `QUOTATION_READY`, `CLOSED`)
  - `rejection_reason TEXT`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `deleted_at TIMESTAMPTZ`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

### 4.2 `enquiry_requirements` (Structured Technical Specifications)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE`
  - `title VARCHAR(255) NOT NULL`
  - `description TEXT`
  - `technical_parameter VARCHAR(255) NOT NULL`
  - `required_value TEXT NOT NULL`
  - `unit VARCHAR(50)`
  - `data_type VARCHAR(50) NOT NULL DEFAULT 'STRING'` (`STRING`, `NUMBER`, `BOOLEAN`, `RANGE`, `ENUM`)
  - `is_mandatory BOOLEAN NOT NULL DEFAULT true`
  - `source_reference VARCHAR(255)`
  - `remarks TEXT`
  - `status VARCHAR(50) NOT NULL DEFAULT 'SPECIFIED'` (`SPECIFIED`, `FEASIBLE`, `NOT_FEASIBLE`, `NEEDS_CLARIFICATION`, `DEVIATION_ACCEPTED`)
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

### 4.3 `enquiry_technical_reviews` (Engineering Feasibility Reviews)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE`
  - `reviewer_id UUID NOT NULL REFERENCES organization_memberships(id) ON DELETE RESTRICT`
  - `review_status VARCHAR(50) NOT NULL DEFAULT 'IN_PROGRESS'` (`IN_PROGRESS`, `ACCEPTED`, `REJECTED`, `CLARIFICATION_REQUIRED`)
  - `feasibility_assessment VARCHAR(50) NOT NULL DEFAULT 'FEASIBLE'` (`FEASIBLE`, `FEASIBLE_WITH_DEVIATIONS`, `NOT_FEASIBLE`)
  - `outcome VARCHAR(50)` (`ACCEPTED`, `REJECTED`, `CLARIFICATION_REQUIRED`)
  - `technical_observations TEXT`
  - `missing_information TEXT`
  - `review_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

### 4.4 `enquiry_clarifications` (Technical Q&A Threads)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE`
  - `requirement_id UUID REFERENCES enquiry_requirements(id) ON DELETE SET NULL`
  - `question TEXT NOT NULL`
  - `customer_response TEXT`
  - `raised_by UUID NOT NULL REFERENCES organization_memberships(id) ON DELETE RESTRICT`
  - `assigned_to UUID REFERENCES organization_memberships(id) ON DELETE SET NULL`
  - `status VARCHAR(50) NOT NULL DEFAULT 'OPEN'` (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `WAIVED`)
  - `resolved_at TIMESTAMPTZ`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

### 4.5 `enquiry_documents` (Document Metadata & Object Storage References)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE`
  - `document_name VARCHAR(255) NOT NULL`
  - `document_type VARCHAR(50) NOT NULL DEFAULT 'OTHER'` (`TENDER_RFQ`, `PID_DRAWING`, `ELECTRICAL_SCHEMATIC`, `DATASHEET`, `SITE_PHOTOS`, `COMMERCIAL_TERMS`, `OTHER`)
  - `storage_reference VARCHAR(500) NOT NULL` (Points to external storage; zero binaries in PG)
  - `mime_type VARCHAR(100) NOT NULL`
  - `file_size_bytes BIGINT NOT NULL`
  - `uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL`
  - `version INTEGER NOT NULL DEFAULT 1`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

### 4.6 `enquiry_activities` (Immutable Timeline)

- **Primary Key:** `id UUID DEFAULT gen_random_uuid()`
- **Columns:**
  - `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`
  - `enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE`
  - `actor_id UUID REFERENCES users(id) ON DELETE SET NULL`
  - `activity_type VARCHAR(100) NOT NULL`
  - `description TEXT NOT NULL`
  - `metadata JSONB NOT NULL DEFAULT '{}'::jsonb`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- **Security:** RLS enabled and forced (`FORCE ROW LEVEL SECURITY`).

---

## 5. Planned Tables (Phases 3-6)

| Table Name            | Module       | Planned Phase | Tenancy Model | Description                            |
| :-------------------- | :----------- | :-----------: | :-----------: | :------------------------------------- |
| `quotations`          | `quotations` |    Phase 3    |      RLS      | Commercial quote master containers     |
| `quotation_revisions` | `quotations` |    Phase 3    |      RLS      | Immutable revision snapshots           |
| `quotation_items`     | `quotations` |    Phase 3    |      RLS      | Bill of Materials (BOM) item details   |
| `approval_policies`   | `approvals`  |    Phase 4    |      RLS      | Multi-level margin & discount matrices |
| `approval_requests`   | `approvals`  |    Phase 4    |      RLS      | Authorization requests and decisions   |
| `sales_orders`        | `orders`     |    Phase 6    |      RLS      | Executed customer purchase orders      |
| `audit_logs`          | `audit`      |    Phase 7    |      RLS      | Append-only compliance trail           |

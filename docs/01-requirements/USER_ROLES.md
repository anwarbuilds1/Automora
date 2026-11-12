# User Roles and Permissions Matrix (RBAC)

Automora defines fine-grained Role-Based Access Control (RBAC) reflecting real-world industrial business hierarchies.

---

## 1. Role Definitions

| Role Identifier       | Role Title                                | Primary Responsibilities                                                                                                |
| :-------------------- | :---------------------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| `SUPER_ADMIN`         | Platform Super Administrator              | System-wide monitoring, tenant provisioning, cross-organization maintenance (Internal Automora staff only).             |
| `ORG_ADMIN`           | Organization Administrator                | Tenant configuration, user management, branch setup, approval threshold configuration, PDF template branding.           |
| `MANAGING_DIRECTOR`   | Managing Director / Executive             | Complete visibility across all pipeline data, ultimate commercial approval authority for low-margin or high-value bids. |
| `SALES_MANAGER`       | Sales Manager / HOD                       | Pipeline tracking, lead assignment, quotation review, Level 1 commercial approval authority.                            |
| `SALES_ENGINEER`      | Sales Engineer / Executive                | Lead capture, customer relationship management, opportunity tracking, quotation request submission.                     |
| `ESTIMATION_ENGINEER` | Estimation Engineer / Solutions Architect | Technical review of enquiries, BOM creation, supplier price lookup, direct cost rollup.                                 |
| `PROJECT_MANAGER`     | Project / Execution Manager               | Converts approved quotations into active projects, tracks procurement and assembly milestones.                          |
| `FINANCE_CONTROLLER`  | Finance & Commercial Controller           | Reviews customer credit ratings, verifies tax configurations, approves extended payment terms.                          |
| `READ_ONLY_AUDITOR`   | Compliance / Audit Observer               | Read-only inspection of quotation revisions, approvals, and audit trails.                                               |

---

## 2. Permissions Matrix

| Capability / Action              |    SUPER_ADMIN     |     ORG_ADMIN      |    MANAGING_DIR    |     SALES_MGR      |      SALES_ENG      |     ESTIMATION     |      PROJ_MGR      |      FINANCE       |
| :------------------------------- | :----------------: | :----------------: | :----------------: | :----------------: | :-----------------: | :----------------: | :----------------: | :----------------: |
| **Manage Organization Settings** | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         |         :x:         |        :x:         |        :x:         |        :x:         |
| **Invite & Manage Users**        | :white_check_mark: | :white_check_mark: |        :x:         |        :x:         |         :x:         |        :x:         |        :x:         |        :x:         |
| **Configure Approval Rules**     | :white_check_mark: | :white_check_mark: | :white_check_mark: |        :x:         |         :x:         |        :x:         |        :x:         |        :x:         |
| **Create & Edit Leads**          | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark:  |        :x:         |        :x:         |        :x:         |
| **View All Pipeline Quotes**     | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: |        Scope        |       Scope        |       Scope        | :white_check_mark: |
| **Create / Edit BOM & Items**    | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark:  | :white_check_mark: |        :x:         |        :x:         |
| **View Internal Component Cost** | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: |     Restricted      | :white_check_mark: | :white_check_mark: | :white_check_mark: |
| **Submit Quote for Approval**    | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark:  | :white_check_mark: |        :x:         |        :x:         |
| **Level 1 Approval (Standard)**  | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: |         :x:         |        :x:         |        :x:         |        :x:         |
| **Level 2 Approval (Executive)** | :white_check_mark: | :white_check_mark: | :white_check_mark: |        :x:         |         :x:         |        :x:         |        :x:         |        :x:         |
| **Finance Approval (Terms)**     | :white_check_mark: | :white_check_mark: | :white_check_mark: |        :x:         |         :x:         |        :x:         |        :x:         | :white_check_mark: |
| **Dispatch Quote PDF to Client** | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark:* |        :x:         |        :x:         |        :x:         |
| **Convert Quote to Sales Order** | :white_check_mark: | :white_check_mark: | :white_check_mark: | :white_check_mark: |         :x:         |        :x:         | :white_check_mark: | :white_check_mark: |

_\*Note: Sales Engineers may dispatch quotes only after all required approval gates have cleared._

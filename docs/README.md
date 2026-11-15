# Automora Documentation Directory & Knowledge Base

Welcome to the **Automora** engineering documentation and knowledge base.

Automora ("The Operating System for Industrial Businesses") is an enterprise B2B SaaS platform engineered for industrial automation system integrators, panel builders, process instrumentation suppliers, and PLC/SCADA engineering firms.

All engineering, architecture, and governance decisions are documented in the suites below:

---

## 1. Core Planning & Agent Governance

- **[Master Development Plan](11-ai-development/MASTER_DEVELOPMENT_PLAN.md):** Authoritative product roadmap, 20 industrial lifecycle stages, Phase 0–16 specifications, and edge architecture baseline.
- **[AI-Agent Operating Model](11-ai-development/AI_AGENT_OPERATING_MODEL.md):** Collaboration model uniting human vibe coders and 10 specialized AI coding agents.
- **[Task Lifecycle & Plan Maintenance](11-ai-development/TASK_LIFECYCLE_AND_PLAN_MAINTENANCE.md):** The 18-step task lifecycle, stable task IDs, and 12 master plan update triggers.
- **[Multi-Contributor Coordination](11-ai-development/MULTI_CONTRIBUTOR_COORDINATION.md):** Rules for multiple humans instructing Antigravity, conflict resolution, and ownership.
- **[Phase Plan Register](11-ai-development/PHASE_PLAN_REGISTER.md):** Comprehensive register of all 17 product phases and infrastructure workstreams.
- **[Human Authorization Register](11-ai-development/HUMAN_AUTHORIZATION_REGISTER.md):** Canonical audit register of all human instructions, task authorizations, and frozen gate boundaries.
- **[Phase 4: Approval Policy Engine Plan](11-ai-development/phases/PHASE_04_APPROVAL_POLICY_ENGINE_PLAN.md):** Dedicated 20-section plan for `PROD-PHASE-04` (Step 2A.1 Frozen).
- **[Current Implementation State](11-ai-development/IMPLEMENTATION_STATE.md):** Real-time repository audit, verified modules, active milestones, and quality gate health.
- **[AI Agent Development Protocol](11-ai-development/DEVELOPMENT_PROTOCOL.md):** 11 pre-flight checks and 13 post-flight checks for every task.
- **[Project Context Cheat Sheet](11-ai-development/PROJECT_CONTEXT.md):** Rapid onboarding summary for AI agents and human contributors.
- **Governance Templates:**
  - [Phase Plan Template](11-ai-development/templates/PHASE_PLAN_TEMPLATE.md) (20 mandatory sections).
  - [Step Execution Plan Template](11-ai-development/templates/STEP_EXECUTION_PLAN_TEMPLATE.md) (17 mandatory sections).
  - [Agent Handoff Template](11-ai-development/templates/AGENT_HANDOFF_TEMPLATE.md) (10 mandatory sections).

---

## 2. Documentation Suites Index

```mermaid
flowchart TD
    Docs["docs/ Root"] --> S0["00-introduction"]
    Docs --> S1["01-requirements"]
    Docs --> S2["02-architecture"]
    Docs --> S3["03-engineering & 03-api"]
    Docs --> S4["04-domain & 04-workflows"]
    Docs --> S5["05-database"]
    Docs --> S6["06-api"]
    Docs --> S7["07-devops"]
    Docs --> S8["08-security"]
    Docs --> S9["09-guides"]
    Docs --> S10["10-decisions (ADRs)"]
    Docs --> S11["11-ai-development"]
    Docs --> SA["audits"]
```

### [00 — Introduction](00-introduction/PRODUCT_OVERVIEW.md)

- [Product Vision](00-introduction/PRODUCT_VISION.md) & [Product Overview](00-introduction/PRODUCT_OVERVIEW.md)
- [Industry Domain](00-introduction/INDUSTRY_DOMAIN.md) & [Target Customers](00-introduction/TARGET_CUSTOMERS.md)
- [Industrial Domain Glossary](00-introduction/GLOSSARY.md)

### [01 — Requirements](01-requirements/BUSINESS_REQUIREMENTS.md)

- [Business Requirements](01-requirements/BUSINESS_REQUIREMENTS.md) & [Functional Requirements](01-requirements/FUNCTIONAL_REQUIREMENTS.md)
- [Non-Functional Requirements](01-requirements/NON_FUNCTIONAL_REQUIREMENTS.md)
- [Product & Engineering Roadmap](01-requirements/ROADMAP.md)
- [MVP Scope](01-requirements/MVP_SCOPE.md) & [User Roles](01-requirements/USER_ROLES.md)

### [02 — Architecture](02-architecture/SYSTEM_ARCHITECTURE.md)

- [System Architecture](02-architecture/SYSTEM_ARCHITECTURE.md) & [Architecture Principles](02-architecture/ARCHITECTURE_PRINCIPLES.md)
- [Module Boundaries & Encapsulation](02-architecture/MODULE_BOUNDARIES.md)
- [Kernel Multi-Tenancy (RLS)](02-architecture/MULTI_TENANCY.md) & [Data Flow](02-architecture/DATA_FLOW.md)
- [Security Architecture](02-architecture/SECURITY_ARCHITECTURE.md) & [Authentication/Authorization](02-architecture/AUTHENTICATION_AUTHORIZATION.md)
- [Domain Model](02-architecture/DOMAIN_MODEL.md) & [Quotation Domain Design](02-architecture/QUOTATION_DOMAIN_DESIGN.md)

### [03 — Engineering & API Guidelines](03-engineering/CODING_STANDARDS.md)

- [Coding Standards](03-engineering/CODING_STANDARDS.md) & [SOLID Principles](03-engineering/SOLID_PRINCIPLES.md)
- [File Size & Complexity Policy (250 LOC)](03-engineering/FILE_SIZE_AND_COMPLEXITY.md)
- [Dependency Rules](03-engineering/DEPENDENCY_RULES.md) & [Testing Strategy](03-engineering/TESTING_STRATEGY.md)
- [Error Handling](03-engineering/ERROR_HANDLING.md) & [Logging Standards](03-engineering/LOGGING_STANDARDS.md)

### [04 — Workflows & Domain Logic](04-workflows/QUOTATION_LIFECYCLE.md)

- [Quotation Lifecycle](04-workflows/QUOTATION_LIFECYCLE.md) & [Calculation Specification](04-workflows/QUOTATION_CALCULATION_SPEC.md)
- [Quotation Revisions & Immutability](04-workflows/QUOTATION_REVISION_SPEC.md)
- [Approval Workflow Engine](04-workflows/APPROVAL_WORKFLOW.md)
- [Technical Enquiry Lifecycle](04-workflows/ENQUIRY_LIFECYCLE.md) & [Lead Lifecycle](04-workflows/LEAD_LIFECYCLE.md)

### [05 — Database Design](05-database/DATABASE_DESIGN.md)

- [Database Design & Schemas](05-database/DATABASE_DESIGN.md)
- [Entity Relationships](05-database/ENTITY_RELATIONSHIPS.md) & [Data Integrity](05-database/DATA_INTEGRITY.md)
- [Indexing Strategy](05-database/INDEXING_STRATEGY.md) & [Migrations Runbook](05-database/MIGRATIONS.md)

### [06 — API Specifications](06-api/API_OVERVIEW.md)

- [API Overview](06-api/API_OVERVIEW.md) & [API Contracts](06-api/API_CONTRACTS.md)
- [Authentication](06-api/AUTHENTICATION.md) & [Error Responses](06-api/ERROR_RESPONSES.md)
- [Quotation API Design](06-api/QUOTATION_API_DESIGN.md)

### [07 — DevOps & Edge Infrastructure](07-devops/DEPLOYMENT.md)

- [Deployment Architecture](07-devops/DEPLOYMENT.md) & [CI/CD Pipeline](07-devops/CI_CD.md)
- [Environment Variables](07-devops/ENVIRONMENT_VARIABLES.md) & [Monitoring](07-devops/MONITORING.md)
- [Backups](07-devops/BACKUPS.md), [Disaster Recovery](07-devops/DISASTER_RECOVERY.md), and [Rollback Procedures](07-devops/ROLLBACK.md)

### [08 — Security & Compliance](08-security/ACCESS_CONTROL.md)

- [Access Control](08-security/ACCESS_CONTROL.md) & [Security Policies](08-security/SECURITY_POLICIES.md)
- [Supabase RLS Verification Plan](08-security/SUPABASE_RLS_VERIFICATION_PLAN.md)
- [Audit Logging](08-security/AUDIT_LOGGING.md) & [Secret Management](08-security/SECRET_MANAGEMENT.md)

### [09 — Guides & Documentation](09-guides/developer/GETTING_STARTED.md)

- [Developer Guide: Getting Started](09-guides/developer/GETTING_STARTED.md)
- [Administrator Guide: Organization Setup](09-guides/administrator/ORGANIZATION_SETUP.md)
- [End-User Guide: Quotation Guide](09-guides/end-user/QUOTATION_GUIDE.md)

### [10 — Architecture Decision Records (ADRs)](10-decisions/README.md)

- [ADR Index](10-decisions/README.md)
- [ADR-0010: Standardized Technology Stack & Serverless Edge Architecture](10-decisions/adr/ADR-0010-technology-stack-and-deployment-architecture.md) (Authoritative Target Baseline)

### [Audits & Historical Verification](audits/REPOSITORY_DOCUMENTATION_AND_PLANNING_AUDIT.md)

- [Repository Documentation & Planning Audit](audits/REPOSITORY_DOCUMENTATION_AND_PLANNING_AUDIT.md)
- Historical Phase Verification & Adversarial Security Audits (Phases 1–3)
- Phase 4 Security Specifications & Protocol Reviews

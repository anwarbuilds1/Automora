# Project Structure & Directory Layout: Automora

## 1. Top-Level Directory Layout

```text
automora/
├── .github/              # GitHub Actions workflows and issue/PR templates
├── docs/                 # Complete enterprise documentation suite
├── scripts/              # Repository governance and validation scripts
├── src/                  # Application source code
│   ├── config/           # Environment and global application configuration
│   ├── modules/          # Bounded business domains (Modular Monolith)
│   │   ├── organization/ # Tenancy, Users, Roles, Branches
│   │   ├── crm/          # Leads, Opportunities, Accounts, Contacts
│   │   ├── enquiries/    # Engineering RFQs, Technical Specs
│   │   ├── quotations/   # Quotations, Revisions, BOM, Costing
│   │   ├── approvals/    # Policies, Approval Requests, Escalations
│   │   └── orders/       # Purchase Orders, Sales Orders, Handoff
│   ├── shared/           # Cross-cutting primitives and shared infrastructure
│   │   ├── domain/       # Base Entity, Value Object, Result/Either types
│   │   ├── infrastructure/# Database pool, Event bus, Logger, Cache
│   │   └── errors/       # Standard typed domain and HTTP error classes
│   └── index.ts          # Root application bootstrap entry point
├── AGENTS.md             # AI coding agent operating manual
├── CONTRIBUTING.md       # Contribution guidelines
├── CHANGELOG.md          # Release history
├── LICENSE               # Apache-2.0 License
├── package.json          # Project manifest
└── tsconfig.json         # TypeScript compiler configuration
```

---

## 2. Standard Internal Module Layout

Each module under `src/modules/<module-name>/` strictly follows this four-layer anatomy:

```text
src/modules/quotations/
├── domain/               # Pure business logic (Zero external dependencies)
│   ├── entities/         # Quotation, QuotationRevision, QuotationItem
│   ├── value-objects/    # Money, MarginPercent, RevisionNumber
│   ├── services/         # QuotationCalculator, PricingEngine
│   └── events/           # QuotationApprovedEvent, RevisionCreatedEvent
│
├── application/          # Use cases and application orchestration
│   ├── commands/         # CreateQuotationCommand, SubmitForApprovalCommand
│   ├── queries/          # GetQuotationByIdQuery, ListActiveQuotesQuery
│   └── services/         # QuotationApplicationService
│
├── infrastructure/       # Persistence, external adapters, ORM mappings
│   ├── repositories/     # PostgresQuotationRepository
│   └── pdf/              # PuppeteerPdfRenderer
│
├── presentation/         # HTTP controllers and request validation
│   ├── controllers/      # QuotationController, RevisionController
│   └── dtos/             # CreateQuotationRequestDto, UpdateBOMDto
│
└── index.ts              # Public API Contract (Only entry point for other modules)
```

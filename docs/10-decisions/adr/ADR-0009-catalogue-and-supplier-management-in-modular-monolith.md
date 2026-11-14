# ADR-0009: Product/Service Catalog & Supplier Management Placement

## Status

**Approved** (Incorporating Phase 3 Adversarial Audit Corrections)

## Date

2026-11-13

## Context

Phase 3 requires master catalogues for products (hardware, instrumentation, enclosures) and services (PLC programming, panel wiring, commissioning), as well as supplier records (vendors, special price agreements, lead times).

In an enterprise SaaS platform, catalogues and supplier records are consumed not only by the **Quotation Engine** (Phase 3), but will also be consumed downstream by **Procurement** (Phase 5), **Project Execution** (Phase 6), and **Inventory/Service** (Phase 7).

Furthermore, adversarial review highlighted the need to define:

1. Assembly pricing semantics (`ROLLED_UP` vs `FIXED_KIT`) when catalog assemblies are imported into quotation BOMs.
2. Snapshotting behavior to ensure subsequent catalogue price adjustments never mutate issued quotations.
3. Supplier quotation validity monitoring.

## Decision

We establish **Dedicated Co-located Bounded Contexts**: `catalog` and `suppliers`:

1. **Module Separation:**
   - `src/modules/catalog/`: Owns `CatalogProduct`, `CatalogService`, categories, UOM definitions, and OEM master data.
   - `src/modules/suppliers/`: Owns `Supplier`, `SupplierContact`, `SupplierProductMapping`, and `SupplierQuotation`.
   - `src/modules/quotations/`: Owns `Quotation`, `QuotationVersion`, `QuotationLineItem`, `CostSheet`, `QuotationDocument`, and pricing logic.
2. **Encapsulation via Public APIs:**
   - The quotation engine imports catalog items and supplier records exclusively through `@/modules/catalog` and `@/modules/suppliers` public entry points.
   - When a catalog item is added to a quotation BOM, the quotation line item copies the current part number, description, unit of measure, and list price as a local snapshot, ensuring future catalog edits do not retroactively alter issued quotations.
3. **Assembly Pricing Semantics:**
   - Catalog assemblies support `assemblyPricingMode`:
     - `ROLLED_UP`: Parent header cost and price equal the sum of active child parts.
     - `FIXED_KIT`: Parent has a fixed commercial contract price; child items are included for workshop fabrication and procurement tracking without adding to quoted selling price.
4. **Supplier Quotation Expiration Verification:**
   - Pre-submission validation checks linked `SupplierQuotation.validUntil` against the customer quotation's `validityDays` to warn of supplier cost escalation risks.

## Alternatives Considered

1. **Embedding Catalog and Supplier Tables directly inside `@/modules/quotations`:** Rejected. Creates tight coupling and forces downstream Procurement and Inventory modules to depend on the Quotation module for basic supplier and product data.
2. **Global Shared Database Tables without Module Ownership:** Rejected. Violates Automora's core modular monolith architecture and module boundary governance.

## Consequences

- **Positive:** Clean, domain-driven separation of concerns. Procurement and Inventory can consume suppliers and products without dragging in quotation calculation dependencies. Clear assembly pricing semantics.
- **Negative / Trade-offs:** Requires maintaining three public module entry points instead of one. Completely justified by long-term platform extensibility.

## Security & Multi-Tenancy Impact

All catalog and supplier tables enforce multi-tenancy with `organization_id` and `FORCE ROW LEVEL SECURITY`. Catalog items can optionally support platform-level global OEM masters marked with a system discriminator, while tenant-specific pricing remains strictly isolated.

## References

- [MODULE_BOUNDARIES.md](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/MODULE_BOUNDARIES.md)
- [QUOTATION_DOMAIN_DESIGN.md](file:///home/anwar/Workspace/personal/automora/docs/02-architecture/QUOTATION_DOMAIN_DESIGN.md)
- [PHASE_3_ADVERSARIAL_REVIEW.md](file:///home/anwar/Workspace/personal/automora/docs/audits/PHASE_3_ADVERSARIAL_REVIEW.md)

# Project Context & Domain Reference for AI Agents

## 1. What is Automora?

Automora is an industry-specific Business Operations Automation Platform (B2B SaaS) designed specifically for industrial automation system integrators, process instrumentation suppliers, panel builders, and PLC/SCADA solution providers.

**Core Tagline:** Connect. Automate. Operate.  
**Reference Customer / Design Partner:** AZtec Automation Solutions. _(Rule: Discover and validate workflows; never hardcode AZtec-specific business logic into core tables)._

---

## 2. The Core Problem We Solve

Industrial automation companies build custom cyber-physical systems. Every project involves engineered hardware, fabrication labor, PLC programming hours, and on-site commissioning.

Standard horizontal CRMs (HubSpot, Salesforce) and generic ERPs do not support:

- Dynamic Bills of Materials (BOM) linked to live supplier pricebooks.
- Real-time gross margin calculation and floor protection.
- Immutable quotation revision tracking (`Rev 0`, `Rev 1`, `Rev 2`) with itemized diffs.
- Multi-tier commercial approval matrices tied to margin thresholds.
- Order-to-project BOM freezing.

Automora provides a single, unified operating system designed specifically for these workflows.

---

## 3. Product Architecture & Technical Stack

- **Architecture:** Modular Monolith (Co-located modules with strict logical boundaries).
- **Language:** TypeScript 5.x (Strict mode, no `any`).
- **Runtime:** Node.js 20 LTS.
- **Database:** PostgreSQL 16+ with Row-Level Security (RLS) for multi-tenancy.
- **Validation:** Zod schemas.
- **Testing:** Vitest.
- **File Size Policy:** Strict 250 LOC maximum per source file.

---

## 4. Key Terminology Quick Reference

- **BOM (Bill of Materials):** Itemized schedule of hardware, panel components, engineering labor, and buyouts.
- **Gross Margin %:** Calculated as `((Selling Price - Total Direct Cost) / Selling Price) * 100`.
- **Approval Gate:** Automated rule holding a quotation from customer release until signed off by designated managers.
- **Revision Number:** Monotonically increasing snapshot integer (`0`, `1`, `2`) preserving historical pricing.

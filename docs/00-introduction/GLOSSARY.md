# Domain & Technical Glossary: Automora

This glossary defines standard domain terms and technical acronyms used throughout Automora engineering, architecture, and user documentation.

---

## 1. Industrial & Commercial Domain Terms

| Term                   | Definition                                                                                                                                                                  |
| :--------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AMC**                | **Annual Maintenance Contract:** A recurring service agreement providing routine servicing, preventive inspections, and emergency repairs for installed automation systems. |
| **BOM**                | **Bill of Materials:** A structured list of raw materials, components, assemblies, sub-assemblies, and labor hours required to build an industrial system.                  |
| **Buyout Item**        | A third-party component purchased from an external supplier (e.g., specialized sensor, valve, or server) not manufactured in-house.                                         |
| **Commissioning**      | The phase where the completed control system is tested, tuned, and brought into live operational service on the customer's industrial site.                                 |
| **Enquiry (RFQ)**      | **Request for Quotation:** An incoming commercial or technical request from a prospective customer outlining project requirements.                                          |
| **FAT**                | **Factory Acceptance Test:** A formal verification process conducted at the panel manufacturer's or integrator's facility before shipping equipment to the client site.     |
| **Gross Margin (%)**   | Calculated as `((Selling Price - Total Direct Cost) / Selling Price) * 100`. The fundamental profitability guardrail enforced by Automora.                                  |
| **I/O Point**          | **Input/Output Point:** A physical or digital connection channel between a field sensor/actuator and a programmable logic controller (PLC).                                 |
| **MCC**                | **Motor Control Center:** An assembly of one or more enclosed sections having a common power bus and primarily containing motor control units.                              |
| **PLC**                | **Programmable Logic Controller:** An industrial digital computer ruggedized for the control of manufacturing processes or robotic devices.                                 |
| **PCC**                | **Power Control Center:** Heavy-duty electrical panel used for distribution and control of power across an industrial plant.                                                |
| **Quotation Revision** | An incremental snapshot of a commercial bid (e.g., `Rev 0`, `Rev 1`), created when changes occur to BOM, scope, or pricing.                                                 |
| **SAT**                | **Site Acceptance Test:** Testing performed at the customer's actual operational facility to certify complete operational readiness.                                        |
| **SCADA**              | **Supervisory Control and Data Acquisition:** Software architecture for high-level process supervisory management.                                                          |
| **VFD**                | **Variable Frequency Drive:** Power electronics device that controls electric motor speed and torque.                                                                       |

---

## 2. Technical & Architectural Terms

| Term                 | Definition                                                                                                                                    |
| :------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| **ADR**              | **Architecture Decision Record:** A structured document capturing an architectural decision, its context, consequences, and alternatives.     |
| **Bounded Context**  | A specific boundary within which a particular domain model applies (e.g., Quotations vs. CRM).                                                |
| **Idempotency Key**  | A unique client-generated token ensuring that network retries of critical actions (e.g. quote approval) cannot be executed more than once.    |
| **LOC**              | **Lines of Code:** Physical lines in a source file. Automora enforces a strict ceiling of **250 LOC** per source file.                        |
| **Modular Monolith** | A software architecture where all code is packaged in a single deployment artifact, but structured into strictly isolated, decoupled modules. |
| **RLS**              | **Row-Level Security:** A PostgreSQL database feature that restricts table rows returned or modified based on the current tenant context.     |
| **Tenant**           | A distinct subscribing organization (e.g., a system integrator company) whose data is completely partitioned from other organizations.        |

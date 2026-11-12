# Integration Architecture: Automora

## 1. External System Integrations

Automora operates within an industrial automation ecosystem requiring integration with communication gateways, external component catalogues, customer ERPs, and cloud storage providers.

```mermaid
flowchart TD
    CORE["Automora Core Modular Monolith"]

    subgraph Messaging["Communications"]
        SMTP["Corporate SMTP / SendGrid"]
        WA["WhatsApp Business API (Twilio / Meta)"]
    end

    subgraph Storage["Cloud Asset Storage"]
        S3["AWS S3 / Cloudflare R2 / GCS"]
    end

    subgraph Suppliers["Component Catalogues & Pricing"]
        PRICE_API["Manufacturer Pricing APIs (Future)"]
        CSV_FEED["Supplier CSV / Excel Pricebooks"]
    end

    subgraph EnterpriseERP["Downstream ERP Systems"]
        ERP["SAP / Tally / Zoho Books / Business Central"]
    end

    CORE -->|"Quotation PDFs & Email Alerts"| SMTP
    CORE -->|"Instant Approval Notifications"| WA
    CORE -->|"Store Schematics & Signed POs"| S3
    CSV_FEED -->|"Bulk Ingest Component Costs"| CORE
    PRICE_API -.->|"Live List Price Lookup"| CORE
    CORE -.->|"Export Confirmed Orders & Invoices"| ERP
```

---

## 2. Integration Adapters & Anti-Corruption Layers (ACL)

To protect the internal domain model from external API changes:

1. **Ports & Adapters Pattern:** Domain services interact with generic interfaces (e.g., `IEmailService`, `IStorageService`, `IMessagingService`).
2. **Infrastructure Implementations:** Concrete implementations (e.g., `SendGridEmailService`, `S3StorageService`) reside strictly inside `src/shared/infrastructure/`.
3. **Fail-Safe Fallbacks:** If an external messaging service (e.g. WhatsApp API) experiences an outage, notifications fall back to email and in-app alert banners without failing the core business transaction.

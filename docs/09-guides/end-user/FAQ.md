# Frequently Asked Questions (FAQ): Automora

### Q1: Why can't I edit my quotation after sending it to the client?

**A:** Approved and sent quotations are legally and commercially binding commitments. Editing an active quotation directly would invalidate approval audit trails. To make changes, click **"Create Revision"**, which generates `Rev 1` (cloning all items) where you can freely update line items, prices, and resubmit for approval.

### Q2: Why is my PDF download watermarked "DRAFT"?

**A:** Your quotation has triggered an internal approval requirement (due to low margin or high value) and is currently in `DRAFT` or `UNDER_REVIEW` status. Once all required managers approve the bid, the watermark is removed automatically.

### Q3: Can I include items with zero cost or zero price?

**A:** Yes, for warranty replacements or complimentary customer documentation. However, overall quotation margin must still satisfy tenant policy thresholds.

### Q4: How does Automora protect confidential customer pricing?

**A:** Automora is strictly multi-tenant. PostgreSQL Row-Level Security ensures that even employees of another company using Automora can never view, search, or access your pricing, BOMs, or customer lists.

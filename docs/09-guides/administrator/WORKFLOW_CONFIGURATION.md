# Administrator Guide: Workflow & Approval Matrix Configuration

## 1. Configuring Approval Matrix Triggers

Administrators customize approval rules under **Settings $\rightarrow$ Workflows $\rightarrow$ Approval Matrix**:

1. **Gross Margin Rules:**
   - _Example:_ Set threshold at `20.0%`. Any quotation revision where `grossMarginPercent < 20.0%` automatically routes to `SALES_MANAGER`.
   - _Example:_ Set deep-discount threshold at `15.0%`. Any quote where `grossMarginPercent < 15.0%` requires `MANAGING_DIRECTOR` approval.
2. **Total Deal Value Rules:**
   - _Example:_ Any quotation exceeding `$50,000` requires executive review regardless of margin.
3. **Credit Terms Rules:**
   - _Example:_ Any quote offering payment terms exceeding 30 days net routes to `FINANCE_CONTROLLER`.

---

## 2. Notification & Escalation Routing

- **Channels:** Configure email, in-app notification, and WhatsApp alert delivery for approval requests.
- **Auto-Escalation:** Configure SLA timeout (e.g. 24 hours). If an approver does not respond within the SLA window, the request escalates to the designated backup approver.

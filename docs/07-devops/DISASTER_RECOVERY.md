# Disaster Recovery & Business Continuity: Automora

## 1. RPO & RTO Objectives

In the event of a catastrophic regional cloud outage or data center disaster:

- **Recovery Point Objective (RPO):** $< 5 \text{ minutes}$ (Maximum permissible data loss).
- **Recovery Time Objective (RTO):** $< 60 \text{ minutes}$ (Maximum permissible downtime).

---

## 2. Disaster Recovery Scenarios & Runbooks

### 2.1 Scenario A: Primary Database Failure (Single Zone)

- **Mitigation:** Managed PostgreSQL cluster configured with High Availability (HA) and synchronous standby replication in an alternate availability zone. Automatic failover triggers in $< 30\text{ seconds}$.

### 2.2 Scenario B: Primary Cloud Region Catastrophic Outage

1. **DNS Re-routing:** Update Global Traffic Manager / Cloudflare DNS to point `api.automora.io` to the secondary failover region.
2. **Promote Secondary Read Replica:** Promote the secondary region cross-region PostgreSQL replica to primary read/write.
3. **Spin Up Secondary Compute Instances:** Activate standby container clusters in the secondary region.
4. **Broadcast Incident Notice:** Notify all tenant administrators via status page.

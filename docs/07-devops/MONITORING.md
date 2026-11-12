# Monitoring, Metrics & Observability: Automora

## 1. Observability Stack

Automora implements the three pillars of observability:

1. **Metrics:** Prometheus metrics exposed via `/metrics` endpoint.
2. **Logs:** Structured JSON logs shipped to Grafana Loki / Datadog / CloudWatch.
3. **Traces:** OpenTelemetry (OTel) distributed tracing for tracking request spans across database queries and external integrations.

---

## 2. Key Golden Signals & Alerts

| Metric                           | Target SLA       | Warning Threshold        | Critical Alert                   |
| :------------------------------- | :--------------- | :----------------------- | :------------------------------- |
| **API Latency (p95)**            | $< 250\text{ms}$ | $> 500\text{ms}$ (5 min) | $> 1500\text{ms}$ (Paging alert) |
| **HTTP 5xx Error Rate**          | $< 0.1\%$        | $> 1.0\%$                | $> 5.0\%$ (Immediate rollback)   |
| **Database Pool Saturation**     | $< 60\%$         | $> 80\%$                 | $> 95\%$                         |
| **Disk Space (DB & Storage)**    | $< 70\%$         | $> 80\%$                 | $> 90\%$                         |
| **Failed Quotation PDF Renders** | $0$              | $> 2$ per hour           | $> 10$ per hour                  |

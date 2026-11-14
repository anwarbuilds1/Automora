import { PoolClient } from 'pg';
import { ServiceRateHistory } from '../../domain/entities/catalog-service';

interface RateHistoryRow {
  id: string;
  organization_id: string;
  service_id: string;
  previous_rate: string;
  new_rate: string;
  currency: string;
  change_reason: string | null;
  changed_by: string | null;
  effective_date: Date;
  created_at: Date;
}

export class PostgresServiceRateRepository {
  async recordRateHistory(
    client: PoolClient,
    data: Omit<ServiceRateHistory, 'id' | 'createdAt'>,
  ): Promise<ServiceRateHistory> {
    const query = `
      INSERT INTO catalog_service_rate_history (
        organization_id, service_id, previous_rate, new_rate,
        currency, change_reason, changed_by, effective_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const res = await client.query<RateHistoryRow>(query, [
      data.organizationId,
      data.serviceId,
      data.previousRate,
      data.newRate,
      data.currency,
      data.changeReason ?? null,
      data.changedBy ?? null,
      data.effectiveDate,
    ]);
    const r = res.rows[0];
    return {
      id: r.id,
      organizationId: r.organization_id,
      serviceId: r.service_id,
      previousRate: r.previous_rate,
      newRate: r.new_rate,
      currency: r.currency,
      changeReason: r.change_reason,
      changedBy: r.changed_by,
      effectiveDate: r.effective_date,
      createdAt: r.created_at,
    };
  }

  async getRateHistory(client: PoolClient, serviceId: string): Promise<ServiceRateHistory[]> {
    const res = await client.query<RateHistoryRow>(
      'SELECT * FROM catalog_service_rate_history WHERE service_id = $1 ORDER BY effective_date DESC',
      [serviceId],
    );
    return res.rows.map((r) => ({
      id: r.id,
      organizationId: r.organization_id,
      serviceId: r.service_id,
      previousRate: r.previous_rate,
      newRate: r.new_rate,
      currency: r.currency,
      changeReason: r.change_reason,
      changedBy: r.changed_by,
      effectiveDate: r.effective_date,
      createdAt: r.created_at,
    }));
  }
}

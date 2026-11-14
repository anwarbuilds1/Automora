import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { CatalogService, ServiceType } from '../../domain/entities/catalog-service';

interface ServiceRow {
  id: string;
  organization_id: string;
  service_code: string;
  name: string;
  service_type: string;
  description: string | null;
  unit_of_measure: string;
  standard_hourly_rate: string;
  currency: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapService(row: ServiceRow): CatalogService {
  return {
    id: row.id,
    organizationId: row.organization_id,
    serviceCode: row.service_code,
    name: row.name,
    serviceType: row.service_type as ServiceType,
    description: row.description,
    unitOfMeasure: row.unit_of_measure,
    standardHourlyRate: row.standard_hourly_rate,
    currency: row.currency,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PostgresServiceRepository {
  async create(
    client: PoolClient,
    data: Omit<CatalogService, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<CatalogService> {
    const sId = id ?? randomUUID();
    const query = `
      INSERT INTO catalog_services (
        id, organization_id, service_code, name, service_type,
        description, unit_of_measure, standard_hourly_rate, currency, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;
    const values = [
      sId,
      data.organizationId,
      data.serviceCode,
      data.name,
      data.serviceType,
      data.description ?? null,
      data.unitOfMeasure,
      data.standardHourlyRate,
      data.currency,
      data.isActive,
    ];
    const res = await client.query<ServiceRow>(query, values);
    return mapService(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<CatalogService | null> {
    const res = await client.query<ServiceRow>(
      'SELECT * FROM catalog_services WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    return res.rows[0] ? mapService(res.rows[0]) : null;
  }

  async findByCode(client: PoolClient, serviceCode: string): Promise<CatalogService | null> {
    const res = await client.query<ServiceRow>(
      'SELECT * FROM catalog_services WHERE service_code = $1 AND deleted_at IS NULL',
      [serviceCode],
    );
    return res.rows[0] ? mapService(res.rows[0]) : null;
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<
      Omit<
        CatalogService,
        'id' | 'organizationId' | 'serviceCode' | 'createdAt' | 'updatedAt' | 'deletedAt'
      >
    >,
  ): Promise<CatalogService | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(updates.name);
    }
    if (updates.serviceType !== undefined) {
      fields.push(`service_type = $${idx++}`);
      values.push(updates.serviceType);
    }
    if (updates.description !== undefined) {
      fields.push(`description = $${idx++}`);
      values.push(updates.description);
    }
    if (updates.unitOfMeasure !== undefined) {
      fields.push(`unit_of_measure = $${idx++}`);
      values.push(updates.unitOfMeasure);
    }
    if (updates.standardHourlyRate !== undefined) {
      fields.push(`standard_hourly_rate = $${idx++}`);
      values.push(updates.standardHourlyRate);
    }
    if (updates.isActive !== undefined) {
      fields.push(`is_active = $${idx++}`);
      values.push(updates.isActive);
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE catalog_services
      SET ${fields.join(', ')}
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING *
    `;
    const res = await client.query<ServiceRow>(query, values);
    return res.rows[0] ? mapService(res.rows[0]) : null;
  }

  async softDelete(client: PoolClient, id: string): Promise<boolean> {
    const res = await client.query(
      'UPDATE catalog_services SET deleted_at = CURRENT_TIMESTAMP WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async list(
    client: PoolClient,
    options?: {
      serviceType?: ServiceType;
      isActive?: boolean;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: CatalogService[]; total: number }> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];
    let idx = 1;

    if (options?.serviceType) {
      conditions.push(`service_type = $${idx++}`);
      values.push(options.serviceType);
    }
    if (options?.isActive !== undefined) {
      conditions.push(`is_active = $${idx++}`);
      values.push(options.isActive);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRes = await client.query<{ count: string }>(
      `SELECT count(*) FROM catalog_services ${whereClause}`,
      values,
    );
    const total = parseInt(countRes.rows[0].count, 10);

    const limit = options?.limit ?? 50;
    const offset = options?.offset ?? 0;
    values.push(limit, offset);

    const query = `
      SELECT * FROM catalog_services
      ${whereClause}
      ORDER BY service_code ASC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    const res = await client.query<ServiceRow>(query, values);
    return { items: res.rows.map(mapService), total };
  }
}

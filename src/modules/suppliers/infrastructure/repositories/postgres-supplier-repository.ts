import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { Supplier, SupplierStatus, SupplierType } from '../../domain/entities/supplier';

interface SupplierRow {
  id: string;
  organization_id: string;
  name: string;
  code: string;
  supplier_type: string;
  tax_id: string | null;
  currency: string;
  payment_terms: string;
  status: string;
  rating: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapSupplier(row: SupplierRow): Supplier {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    code: row.code,
    supplierType: row.supplier_type as SupplierType,
    taxId: row.tax_id,
    currency: row.currency,
    paymentTerms: row.payment_terms,
    status: row.status as SupplierStatus,
    rating: row.rating,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PostgresSupplierRepository {
  async create(
    client: PoolClient,
    data: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<Supplier> {
    const sId = id ?? randomUUID();
    const query = `
      INSERT INTO suppliers (
        id, organization_id, name, code, supplier_type,
        tax_id, currency, payment_terms, status, rating, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;
    const values = [
      sId,
      data.organizationId,
      data.name,
      data.code,
      data.supplierType,
      data.taxId ?? null,
      data.currency,
      data.paymentTerms,
      data.status,
      data.rating ?? null,
      data.notes ?? null,
    ];
    const res = await client.query<SupplierRow>(query, values);
    return mapSupplier(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<Supplier | null> {
    const res = await client.query<SupplierRow>(
      'SELECT * FROM suppliers WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    return res.rows[0] ? mapSupplier(res.rows[0]) : null;
  }

  async findByCode(client: PoolClient, code: string): Promise<Supplier | null> {
    const res = await client.query<SupplierRow>(
      'SELECT * FROM suppliers WHERE code = $1 AND deleted_at IS NULL',
      [code],
    );
    return res.rows[0] ? mapSupplier(res.rows[0]) : null;
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<
      Omit<Supplier, 'id' | 'organizationId' | 'code' | 'createdAt' | 'updatedAt' | 'deletedAt'>
    >,
  ): Promise<Supplier | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(updates.name);
    }
    if (updates.supplierType !== undefined) {
      fields.push(`supplier_type = $${idx++}`);
      values.push(updates.supplierType);
    }
    if (updates.taxId !== undefined) {
      fields.push(`tax_id = $${idx++}`);
      values.push(updates.taxId);
    }
    if (updates.currency !== undefined) {
      fields.push(`currency = $${idx++}`);
      values.push(updates.currency);
    }
    if (updates.paymentTerms !== undefined) {
      fields.push(`payment_terms = $${idx++}`);
      values.push(updates.paymentTerms);
    }
    if (updates.status !== undefined) {
      fields.push(`status = $${idx++}`);
      values.push(updates.status);
    }
    if (updates.rating !== undefined) {
      fields.push(`rating = $${idx++}`);
      values.push(updates.rating);
    }
    if (updates.notes !== undefined) {
      fields.push(`notes = $${idx++}`);
      values.push(updates.notes);
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE suppliers
      SET ${fields.join(', ')}
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING *
    `;
    const res = await client.query<SupplierRow>(query, values);
    return res.rows[0] ? mapSupplier(res.rows[0]) : null;
  }

  async softDelete(client: PoolClient, id: string): Promise<boolean> {
    const res = await client.query(
      'UPDATE suppliers SET deleted_at = CURRENT_TIMESTAMP WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async list(
    client: PoolClient,
    options?: {
      search?: string;
      status?: SupplierStatus;
      supplierType?: SupplierType;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: Supplier[]; total: number }> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];
    let idx = 1;

    if (options?.search) {
      conditions.push(`(name ILIKE $${idx} OR code ILIKE $${idx})`);
      values.push(`%${options.search}%`);
      idx++;
    }
    if (options?.status) {
      conditions.push(`status = $${idx++}`);
      values.push(options.status);
    }
    if (options?.supplierType) {
      conditions.push(`supplier_type = $${idx++}`);
      values.push(options.supplierType);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRes = await client.query<{ count: string }>(
      `SELECT count(*) FROM suppliers ${whereClause}`,
      values,
    );
    const total = parseInt(countRes.rows[0].count, 10);

    const limit = options?.limit ?? 50;
    const offset = options?.offset ?? 0;
    values.push(limit, offset);

    const query = `
      SELECT * FROM suppliers
      ${whereClause}
      ORDER BY name ASC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    const res = await client.query<SupplierRow>(query, values);
    return { items: res.rows.map(mapSupplier), total };
  }
}

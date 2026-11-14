import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { Customer, CustomerStatus, CustomerType, Address } from '../../domain/entities/customer';

interface CustomerRow {
  id: string;
  organization_id: string;
  name: string;
  code: string | null;
  customer_type: string;
  industry: string | null;
  gstin: string | null;
  pan: string | null;
  billing_address: Address;
  shipping_address: Address;
  status: string;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapRow(row: CustomerRow): Customer {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    code: row.code,
    customerType: row.customer_type as CustomerType,
    industry: row.industry,
    gstin: row.gstin,
    pan: row.pan,
    billingAddress: row.billing_address ?? {},
    shippingAddress: row.shipping_address ?? {},
    status: row.status as CustomerStatus,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PostgresCustomerRepository {
  async create(
    client: PoolClient,
    customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<Customer> {
    const customerId = id ?? randomUUID();
    const query = `
      INSERT INTO customers (
        id, organization_id, name, code, customer_type, industry,
        gstin, pan, billing_address, shipping_address, status, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `;
    const values = [
      customerId,
      customer.organizationId,
      customer.name,
      customer.code ?? null,
      customer.customerType ?? 'PROSPECT',
      customer.industry ?? null,
      customer.gstin ?? null,
      customer.pan ?? null,
      JSON.stringify(customer.billingAddress ?? {}),
      JSON.stringify(customer.shippingAddress ?? {}),
      customer.status ?? 'ACTIVE',
      customer.notes ?? null,
    ];

    const result = await client.query<CustomerRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<Customer | null> {
    const query = `
      SELECT * FROM customers 
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await client.query<CustomerRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async findByCode(client: PoolClient, code: string): Promise<Customer | null> {
    const query = `
      SELECT * FROM customers 
      WHERE code = $1 AND deleted_at IS NULL
    `;
    const result = await client.query<CustomerRow>(query, [code]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<Customer>,
  ): Promise<Customer | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(updates.name);
    }
    if (updates.code !== undefined) {
      fields.push(`code = $${idx++}`);
      values.push(updates.code);
    }
    if (updates.customerType !== undefined) {
      fields.push(`customer_type = $${idx++}`);
      values.push(updates.customerType);
    }
    if (updates.industry !== undefined) {
      fields.push(`industry = $${idx++}`);
      values.push(updates.industry);
    }
    if (updates.gstin !== undefined) {
      fields.push(`gstin = $${idx++}`);
      values.push(updates.gstin);
    }
    if (updates.pan !== undefined) {
      fields.push(`pan = $${idx++}`);
      values.push(updates.pan);
    }
    if (updates.billingAddress !== undefined) {
      fields.push(`billing_address = $${idx++}`);
      values.push(JSON.stringify(updates.billingAddress));
    }
    if (updates.shippingAddress !== undefined) {
      fields.push(`shipping_address = $${idx++}`);
      values.push(JSON.stringify(updates.shippingAddress));
    }
    if (updates.status !== undefined) {
      fields.push(`status = $${idx++}`);
      values.push(updates.status);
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
      UPDATE customers 
      SET ${fields.join(', ')} 
      WHERE id = $1 AND deleted_at IS NULL 
      RETURNING *
    `;
    const result = await client.query<CustomerRow>(query, values);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async list(
    client: PoolClient,
    options?: { status?: string; search?: string; limit?: number; offset?: number },
  ): Promise<{ items: Customer[]; total: number }> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];
    let idx = 1;

    if (options?.status) {
      conditions.push(`status = $${idx++}`);
      values.push(options.status);
    }
    if (options?.search) {
      conditions.push(`(name ILIKE $${idx} OR code ILIKE $${idx})`);
      values.push(`%${options.search}%`);
      idx++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countResult = await client.query<{ count: string }>(
      `SELECT count(*) FROM customers ${whereClause}`,
      values,
    );
    const total = parseInt(countResult.rows[0]?.count ?? '0', 10);

    const limit = options?.limit ?? 50;
    const offset = options?.offset ?? 0;
    const dataValues = [...values, limit, offset];
    const dataResult = await client.query<CustomerRow>(
      `SELECT * FROM customers ${whereClause} ORDER BY name ASC LIMIT $${idx++} OFFSET $${idx++}`,
      dataValues,
    );

    return {
      items: dataResult.rows.map(mapRow),
      total,
    };
  }

  async softDelete(client: PoolClient, id: string): Promise<boolean> {
    const query = `
      UPDATE customers 
      SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await client.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}

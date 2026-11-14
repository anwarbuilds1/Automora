import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { SupplierContact } from '../../domain/entities/supplier';

interface ContactRow {
  id: string;
  organization_id: string;
  supplier_id: string;
  name: string;
  designation: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  is_primary: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapContact(row: ContactRow): SupplierContact {
  return {
    id: row.id,
    organizationId: row.organization_id,
    supplierId: row.supplier_id,
    name: row.name,
    designation: row.designation,
    department: row.department,
    email: row.email,
    phone: row.phone,
    isPrimary: row.is_primary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PostgresSupplierContactRepository {
  async create(
    client: PoolClient,
    data: Omit<SupplierContact, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<SupplierContact> {
    const contactId = id ?? randomUUID();
    const query = `
      INSERT INTO supplier_contacts (
        id, organization_id, supplier_id, name, designation,
        department, email, phone, is_primary
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const values = [
      contactId,
      data.organizationId,
      data.supplierId,
      data.name,
      data.designation ?? null,
      data.department ?? null,
      data.email ?? null,
      data.phone ?? null,
      data.isPrimary,
    ];
    const res = await client.query<ContactRow>(query, values);
    return mapContact(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<SupplierContact | null> {
    const res = await client.query<ContactRow>(
      'SELECT * FROM supplier_contacts WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    return res.rows[0] ? mapContact(res.rows[0]) : null;
  }

  async listBySupplier(client: PoolClient, supplierId: string): Promise<SupplierContact[]> {
    const res = await client.query<ContactRow>(
      'SELECT * FROM supplier_contacts WHERE supplier_id = $1 AND deleted_at IS NULL ORDER BY is_primary DESC, name ASC',
      [supplierId],
    );
    return res.rows.map(mapContact);
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<
      Omit<
        SupplierContact,
        'id' | 'organizationId' | 'supplierId' | 'createdAt' | 'updatedAt' | 'deletedAt'
      >
    >,
  ): Promise<SupplierContact | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(updates.name);
    }
    if (updates.designation !== undefined) {
      fields.push(`designation = $${idx++}`);
      values.push(updates.designation);
    }
    if (updates.department !== undefined) {
      fields.push(`department = $${idx++}`);
      values.push(updates.department);
    }
    if (updates.email !== undefined) {
      fields.push(`email = $${idx++}`);
      values.push(updates.email);
    }
    if (updates.phone !== undefined) {
      fields.push(`phone = $${idx++}`);
      values.push(updates.phone);
    }
    if (updates.isPrimary !== undefined) {
      fields.push(`is_primary = $${idx++}`);
      values.push(updates.isPrimary);
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE supplier_contacts
      SET ${fields.join(', ')}
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING *
    `;
    const res = await client.query<ContactRow>(query, values);
    return res.rows[0] ? mapContact(res.rows[0]) : null;
  }

  async softDelete(client: PoolClient, id: string): Promise<boolean> {
    const res = await client.query(
      'UPDATE supplier_contacts SET deleted_at = CURRENT_TIMESTAMP WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    return (res.rowCount ?? 0) > 0;
  }
}

import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { Contact, ContactStatus } from '../../domain/entities/contact';

interface ContactRow {
  id: string;
  organization_id: string;
  customer_id: string;
  first_name: string;
  last_name: string;
  designation: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  is_primary: boolean;
  status: string;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapRow(row: ContactRow): Contact {
  return {
    id: row.id,
    organizationId: row.organization_id,
    customerId: row.customer_id,
    firstName: row.first_name,
    lastName: row.last_name,
    designation: row.designation,
    department: row.department,
    email: row.email,
    phone: row.phone,
    mobile: row.mobile,
    isPrimary: row.is_primary,
    status: row.status as ContactStatus,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PostgresContactRepository {
  async create(
    client: PoolClient,
    contact: Omit<Contact, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<Contact> {
    const contactId = id ?? randomUUID();

    if (contact.isPrimary) {
      await client.query('UPDATE customer_contacts SET is_primary = false WHERE customer_id = $1', [
        contact.customerId,
      ]);
    }

    const query = `
      INSERT INTO customer_contacts (
        id, organization_id, customer_id, first_name, last_name,
        designation, department, email, phone, mobile,
        is_primary, status, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `;
    const values = [
      contactId,
      contact.organizationId,
      contact.customerId,
      contact.firstName,
      contact.lastName,
      contact.designation ?? null,
      contact.department ?? null,
      contact.email ?? null,
      contact.phone ?? null,
      contact.mobile ?? null,
      contact.isPrimary ?? false,
      contact.status ?? 'ACTIVE',
      contact.notes ?? null,
    ];

    const result = await client.query<ContactRow>(query, values);
    return mapRow(result.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<Contact | null> {
    const query = `
      SELECT * FROM customer_contacts 
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await client.query<ContactRow>(query, [id]);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async listByCustomer(client: PoolClient, customerId: string): Promise<Contact[]> {
    const query = `
      SELECT * FROM customer_contacts 
      WHERE customer_id = $1 AND deleted_at IS NULL 
      ORDER BY is_primary DESC, first_name ASC
    `;
    const result = await client.query<ContactRow>(query, [customerId]);
    return result.rows.map(mapRow);
  }

  async update(client: PoolClient, id: string, updates: Partial<Contact>): Promise<Contact | null> {
    const existing = await this.findById(client, id);
    if (!existing) {
      return null;
    }

    if (updates.isPrimary) {
      await client.query('UPDATE customer_contacts SET is_primary = false WHERE customer_id = $1', [
        existing.customerId,
      ]);
    }

    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.firstName !== undefined) {
      fields.push(`first_name = $${idx++}`);
      values.push(updates.firstName);
    }
    if (updates.lastName !== undefined) {
      fields.push(`last_name = $${idx++}`);
      values.push(updates.lastName);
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
    if (updates.mobile !== undefined) {
      fields.push(`mobile = $${idx++}`);
      values.push(updates.mobile);
    }
    if (updates.isPrimary !== undefined) {
      fields.push(`is_primary = $${idx++}`);
      values.push(updates.isPrimary);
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
      return existing;
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    const query = `
      UPDATE customer_contacts 
      SET ${fields.join(', ')} 
      WHERE id = $1 AND deleted_at IS NULL 
      RETURNING *
    `;
    const result = await client.query<ContactRow>(query, values);
    return result.rows.length > 0 ? mapRow(result.rows[0]) : null;
  }

  async setPrimary(client: PoolClient, customerId: string, contactId: string): Promise<void> {
    await client.query(
      'UPDATE customer_contacts SET is_primary = false, updated_at = CURRENT_TIMESTAMP WHERE customer_id = $1',
      [customerId],
    );
    await client.query(
      'UPDATE customer_contacts SET is_primary = true, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [contactId],
    );
  }

  async softDelete(client: PoolClient, id: string): Promise<boolean> {
    const query = `
      UPDATE customer_contacts 
      SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $1 AND deleted_at IS NULL
    `;
    const result = await client.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}

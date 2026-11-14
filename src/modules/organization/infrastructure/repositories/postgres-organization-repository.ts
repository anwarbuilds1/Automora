import { randomUUID } from 'crypto';
import { PoolClient, QueryResult } from 'pg';
import { CreateOrganizationInput, Organization } from '../../domain/entities/organization';

interface OrganizationRow {
  id: string;
  name: string;
  slug: string;
  currency: string;
  status: Organization['status'];
  settings: Record<string, unknown>;
  created_at: Date;
  updated_at: Date;
}

export class PostgresOrganizationRepository {
  private mapRow(row: OrganizationRow): Organization {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      currency: row.currency,
      status: row.status,
      settings: row.settings || {},
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public async create(
    client: PoolClient,
    input: CreateOrganizationInput & { id?: string },
  ): Promise<Organization> {
    const orgId = input.id ?? randomUUID();

    // Set transaction-local tenant context so RETURNING * satisfies RLS SELECT policy
    await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [orgId]);

    const query = `
      INSERT INTO organizations (id, name, slug, currency, settings)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const values = [
      orgId,
      input.name,
      input.slug,
      input.currency || 'USD',
      JSON.stringify(input.settings || {}),
    ];
    const result: QueryResult<OrganizationRow> = await client.query(query, values);
    return this.mapRow(result.rows[0]);
  }

  public async findById(client: PoolClient, id: string): Promise<Organization | null> {
    const query = `
      SELECT * FROM organizations
      WHERE id = $1;
    `;
    const result: QueryResult<OrganizationRow> = await client.query(query, [id]);
    if (result.rows.length === 0) {
      return null;
    }
    return this.mapRow(result.rows[0]);
  }

  public async findBySlug(client: PoolClient, slug: string): Promise<Organization | null> {
    const query = `
      SELECT * FROM organizations
      WHERE slug = $1;
    `;
    const result: QueryResult<OrganizationRow> = await client.query(query, [slug]);
    if (result.rows.length === 0) {
      return null;
    }
    return this.mapRow(result.rows[0]);
  }

  public async update(
    client: PoolClient,
    id: string,
    data: Partial<CreateOrganizationInput>,
  ): Promise<Organization | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let paramIndex = 2;

    if (data.name !== undefined) {
      fields.push(`name = $${paramIndex++}`);
      values.push(data.name);
    }
    if (data.currency !== undefined) {
      fields.push(`currency = $${paramIndex++}`);
      values.push(data.currency);
    }
    if (data.settings !== undefined) {
      fields.push(`settings = $${paramIndex++}`);
      values.push(JSON.stringify(data.settings));
    }

    if (fields.length === 0) {
      return this.findById(client, id);
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);

    const query = `
      UPDATE organizations
      SET ${fields.join(', ')}
      WHERE id = $1
      RETURNING *;
    `;
    const result: QueryResult<OrganizationRow> = await client.query(query, values);
    if (result.rows.length === 0) {
      return null;
    }
    return this.mapRow(result.rows[0]);
  }

  public async delete(client: PoolClient, id: string): Promise<boolean> {
    const query = `
      DELETE FROM organizations
      WHERE id = $1;
    `;
    const result = await client.query(query, [id]);
    return (result.rowCount ?? 0) > 0;
  }
}

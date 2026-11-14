import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { CatalogCategory } from '../../domain/entities/catalog-category';

interface CategoryRow {
  id: string;
  organization_id: string;
  code: string;
  name: string;
  description: string | null;
  parent_category_id: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: CategoryRow): CatalogCategory {
  return {
    id: row.id,
    organizationId: row.organization_id,
    code: row.code,
    name: row.name,
    description: row.description,
    parentCategoryId: row.parent_category_id,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PostgresCategoryRepository {
  async create(
    client: PoolClient,
    data: Omit<CatalogCategory, 'id' | 'createdAt' | 'updatedAt'>,
    id?: string,
  ): Promise<CatalogCategory> {
    const categoryId = id ?? randomUUID();
    const query = `
      INSERT INTO catalog_categories (
        id, organization_id, code, name, description, parent_category_id, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    const values = [
      categoryId,
      data.organizationId,
      data.code,
      data.name,
      data.description ?? null,
      data.parentCategoryId ?? null,
      data.isActive,
    ];
    const res = await client.query<CategoryRow>(query, values);
    return mapRow(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<CatalogCategory | null> {
    const res = await client.query<CategoryRow>('SELECT * FROM catalog_categories WHERE id = $1', [
      id,
    ]);
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async findByCode(client: PoolClient, code: string): Promise<CatalogCategory | null> {
    const res = await client.query<CategoryRow>(
      'SELECT * FROM catalog_categories WHERE code = $1',
      [code],
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<
      Omit<CatalogCategory, 'id' | 'organizationId' | 'code' | 'createdAt' | 'updatedAt'>
    >,
  ): Promise<CatalogCategory | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(updates.name);
    }
    if (updates.description !== undefined) {
      fields.push(`description = $${idx++}`);
      values.push(updates.description);
    }
    if (updates.parentCategoryId !== undefined) {
      fields.push(`parent_category_id = $${idx++}`);
      values.push(updates.parentCategoryId);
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
      UPDATE catalog_categories
      SET ${fields.join(', ')}
      WHERE id = $1
      RETURNING *
    `;
    const res = await client.query<CategoryRow>(query, values);
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async isAncestor(client: PoolClient, ancestorId: string, targetId: string): Promise<boolean> {
    const query = `
      WITH RECURSIVE category_tree AS (
        SELECT id, parent_category_id FROM catalog_categories WHERE id = $1
        UNION ALL
        SELECT c.id, c.parent_category_id
        FROM catalog_categories c
        INNER JOIN category_tree ct ON c.id = ct.parent_category_id
      )
      SELECT 1 FROM category_tree WHERE id = $2 LIMIT 1;
    `;
    const res = await client.query(query, [targetId, ancestorId]);
    return res.rows.length > 0;
  }

  async list(
    client: PoolClient,
    options?: { isActive?: boolean; limit?: number; offset?: number },
  ): Promise<{ items: CatalogCategory[]; total: number }> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (options?.isActive !== undefined) {
      conditions.push(`is_active = $${idx++}`);
      values.push(options.isActive);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await client.query<{ count: string }>(
      `SELECT count(*) FROM catalog_categories ${whereClause}`,
      values,
    );
    const total = parseInt(countRes.rows[0].count, 10);

    const limit = options?.limit ?? 50;
    const offset = options?.offset ?? 0;
    values.push(limit, offset);

    const query = `
      SELECT * FROM catalog_categories
      ${whereClause}
      ORDER BY name ASC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    const res = await client.query<CategoryRow>(query, values);
    return { items: res.rows.map(mapRow), total };
  }
}

import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { CatalogProduct } from '../../domain/entities/catalog-product';

interface ProductRow {
  id: string;
  organization_id: string;
  category_id: string | null;
  sku: string;
  name: string;
  category: string;
  manufacturer: string;
  model_series: string | null;
  part_number: string;
  technical_description: string | null;
  unit_of_measure: string;
  standard_list_price: string;
  currency: string;
  specifications: Record<string, unknown>;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapProduct(row: ProductRow): CatalogProduct {
  return {
    id: row.id,
    organizationId: row.organization_id,
    categoryId: row.category_id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    manufacturer: row.manufacturer,
    modelSeries: row.model_series,
    partNumber: row.part_number,
    technicalDescription: row.technical_description,
    unitOfMeasure: row.unit_of_measure,
    standardListPrice: row.standard_list_price,
    currency: row.currency,
    specifications: row.specifications ?? {},
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PostgresProductRepository {
  async create(
    client: PoolClient,
    data: Omit<CatalogProduct, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    id?: string,
  ): Promise<CatalogProduct> {
    const prodId = id ?? randomUUID();
    const query = `
      INSERT INTO catalog_products (
        id, organization_id, category_id, sku, name, category,
        manufacturer, model_series, part_number, technical_description,
        unit_of_measure, standard_list_price, currency, specifications, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `;
    const values = [
      prodId,
      data.organizationId,
      data.categoryId ?? null,
      data.sku,
      data.name,
      data.category,
      data.manufacturer,
      data.modelSeries ?? null,
      data.partNumber,
      data.technicalDescription ?? null,
      data.unitOfMeasure,
      data.standardListPrice,
      data.currency,
      JSON.stringify(data.specifications ?? {}),
      data.isActive,
    ];
    const res = await client.query<ProductRow>(query, values);
    return mapProduct(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<CatalogProduct | null> {
    const res = await client.query<ProductRow>(
      'SELECT * FROM catalog_products WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    return res.rows[0] ? mapProduct(res.rows[0]) : null;
  }

  async findBySku(client: PoolClient, sku: string): Promise<CatalogProduct | null> {
    const res = await client.query<ProductRow>(
      'SELECT * FROM catalog_products WHERE sku = $1 AND deleted_at IS NULL',
      [sku],
    );
    return res.rows[0] ? mapProduct(res.rows[0]) : null;
  }

  async update(
    client: PoolClient,
    id: string,
    updates: Partial<
      Omit<
        CatalogProduct,
        'id' | 'organizationId' | 'sku' | 'createdAt' | 'updatedAt' | 'deletedAt'
      >
    >,
  ): Promise<CatalogProduct | null> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    if (updates.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(updates.name);
    }
    if (updates.categoryId !== undefined) {
      fields.push(`category_id = $${idx++}`);
      values.push(updates.categoryId);
    }
    if (updates.category !== undefined) {
      fields.push(`category = $${idx++}`);
      values.push(updates.category);
    }
    if (updates.manufacturer !== undefined) {
      fields.push(`manufacturer = $${idx++}`);
      values.push(updates.manufacturer);
    }
    if (updates.modelSeries !== undefined) {
      fields.push(`model_series = $${idx++}`);
      values.push(updates.modelSeries);
    }
    if (updates.partNumber !== undefined) {
      fields.push(`part_number = $${idx++}`);
      values.push(updates.partNumber);
    }
    if (updates.technicalDescription !== undefined) {
      fields.push(`technical_description = $${idx++}`);
      values.push(updates.technicalDescription);
    }
    if (updates.unitOfMeasure !== undefined) {
      fields.push(`unit_of_measure = $${idx++}`);
      values.push(updates.unitOfMeasure);
    }
    if (updates.standardListPrice !== undefined) {
      fields.push(`standard_list_price = $${idx++}`);
      values.push(updates.standardListPrice);
    }
    if (updates.specifications !== undefined) {
      fields.push(`specifications = $${idx++}`);
      values.push(JSON.stringify(updates.specifications));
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
      UPDATE catalog_products
      SET ${fields.join(', ')}
      WHERE id = $1 AND deleted_at IS NULL
      RETURNING *
    `;
    const res = await client.query<ProductRow>(query, values);
    return res.rows[0] ? mapProduct(res.rows[0]) : null;
  }

  async softDelete(client: PoolClient, id: string): Promise<boolean> {
    const res = await client.query(
      'UPDATE catalog_products SET deleted_at = CURRENT_TIMESTAMP WHERE id = $1 AND deleted_at IS NULL',
      [id],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async list(
    client: PoolClient,
    options?: {
      search?: string;
      manufacturer?: string;
      category?: string;
      isActive?: boolean;
      limit?: number;
      offset?: number;
    },
  ): Promise<{ items: CatalogProduct[]; total: number }> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];
    let idx = 1;

    if (options?.search) {
      conditions.push(`(name ILIKE $${idx} OR sku ILIKE $${idx} OR part_number ILIKE $${idx})`);
      values.push(`%${options.search}%`);
      idx++;
    }
    if (options?.manufacturer) {
      conditions.push(`manufacturer ILIKE $${idx++}`);
      values.push(options.manufacturer);
    }
    if (options?.category) {
      conditions.push(`category ILIKE $${idx++}`);
      values.push(options.category);
    }
    if (options?.isActive !== undefined) {
      conditions.push(`is_active = $${idx++}`);
      values.push(options.isActive);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRes = await client.query<{ count: string }>(
      `SELECT count(*) FROM catalog_products ${whereClause}`,
      values,
    );
    const total = parseInt(countRes.rows[0].count, 10);

    const limit = options?.limit ?? 50;
    const offset = options?.offset ?? 0;
    values.push(limit, offset);

    const query = `
      SELECT * FROM catalog_products
      ${whereClause}
      ORDER BY name ASC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    const res = await client.query<ProductRow>(query, values);
    return { items: res.rows.map(mapProduct), total };
  }
}

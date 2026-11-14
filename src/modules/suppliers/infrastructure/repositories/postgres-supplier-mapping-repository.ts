import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { SupplierProductMapping } from '../../domain/entities/supplier-product-mapping';

interface MappingRow {
  id: string;
  organization_id: string;
  supplier_id: string;
  catalog_product_id: string;
  supplier_part_number: string | null;
  standard_discount_percent: string;
  standard_lead_time_days: number | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

function mapRow(row: MappingRow): SupplierProductMapping {
  return {
    id: row.id,
    organizationId: row.organization_id,
    supplierId: row.supplier_id,
    catalogProductId: row.catalog_product_id,
    supplierPartNumber: row.supplier_part_number,
    standardDiscountPercent: row.standard_discount_percent,
    standardLeadTimeDays: row.standard_lead_time_days,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PostgresSupplierMappingRepository {
  async upsert(
    client: PoolClient,
    data: Omit<SupplierProductMapping, 'id' | 'createdAt' | 'updatedAt'>,
    id?: string,
  ): Promise<SupplierProductMapping> {
    const mapId = id ?? randomUUID();
    const query = `
      INSERT INTO supplier_product_mappings (
        id, organization_id, supplier_id, catalog_product_id,
        supplier_part_number, standard_discount_percent, standard_lead_time_days, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (organization_id, supplier_id, catalog_product_id)
      DO UPDATE SET
        supplier_part_number = EXCLUDED.supplier_part_number,
        standard_discount_percent = EXCLUDED.standard_discount_percent,
        standard_lead_time_days = EXCLUDED.standard_lead_time_days,
        notes = EXCLUDED.notes,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    const values = [
      mapId,
      data.organizationId,
      data.supplierId,
      data.catalogProductId,
      data.supplierPartNumber ?? null,
      data.standardDiscountPercent,
      data.standardLeadTimeDays ?? null,
      data.notes ?? null,
    ];
    const res = await client.query<MappingRow>(query, values);
    return mapRow(res.rows[0]);
  }

  async find(
    client: PoolClient,
    supplierId: string,
    catalogProductId: string,
  ): Promise<SupplierProductMapping | null> {
    const res = await client.query<MappingRow>(
      'SELECT * FROM supplier_product_mappings WHERE supplier_id = $1 AND catalog_product_id = $2',
      [supplierId, catalogProductId],
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async listBySupplier(client: PoolClient, supplierId: string): Promise<SupplierProductMapping[]> {
    const res = await client.query<MappingRow>(
      'SELECT * FROM supplier_product_mappings WHERE supplier_id = $1 ORDER BY created_at DESC',
      [supplierId],
    );
    return res.rows.map(mapRow);
  }
}

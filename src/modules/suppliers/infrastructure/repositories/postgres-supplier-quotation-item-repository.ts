import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import { SupplierQuotationItem } from '../../domain/entities/supplier-quotation';

interface ItemRow {
  id: string;
  organization_id: string;
  supplier_quotation_id: string;
  catalog_product_id: string | null;
  part_number: string;
  description: string;
  quantity: string;
  unit_cost: string;
  discount_percent: string;
  net_unit_cost: string;
  lead_time_days: number | null;
  notes: string | null;
  created_at: Date;
}

function mapItem(row: ItemRow): SupplierQuotationItem {
  return {
    id: row.id,
    organizationId: row.organization_id,
    supplierQuotationId: row.supplier_quotation_id,
    catalogProductId: row.catalog_product_id,
    partNumber: row.part_number,
    description: row.description,
    quantity: row.quantity,
    unitCost: row.unit_cost,
    discountPercent: row.discount_percent,
    netUnitCost: row.net_unit_cost,
    leadTimeDays: row.lead_time_days,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export class PostgresSupplierQuotationItemRepository {
  async createMany(
    client: PoolClient,
    items: Omit<SupplierQuotationItem, 'id' | 'createdAt'>[],
  ): Promise<SupplierQuotationItem[]> {
    const created: SupplierQuotationItem[] = [];
    for (const item of items) {
      const itemId = randomUUID();
      const query = `
        INSERT INTO supplier_quotation_items (
          id, organization_id, supplier_quotation_id, catalog_product_id,
          part_number, description, quantity, unit_cost, discount_percent,
          net_unit_cost, lead_time_days, notes
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
      `;
      const values = [
        itemId,
        item.organizationId,
        item.supplierQuotationId,
        item.catalogProductId ?? null,
        item.partNumber,
        item.description,
        item.quantity,
        item.unitCost,
        item.discountPercent,
        item.netUnitCost,
        item.leadTimeDays ?? null,
        item.notes ?? null,
      ];
      const res = await client.query<ItemRow>(query, values);
      created.push(mapItem(res.rows[0]));
    }
    return created;
  }

  async listByQuotation(client: PoolClient, quotationId: string): Promise<SupplierQuotationItem[]> {
    const res = await client.query<ItemRow>(
      'SELECT * FROM supplier_quotation_items WHERE supplier_quotation_id = $1 ORDER BY created_at ASC',
      [quotationId],
    );
    return res.rows.map(mapItem);
  }
}

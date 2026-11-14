import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import {
  QuotationLineItem,
  QuotationLineItemProps,
} from '../../domain/entities/quotation-line-item';
import { ItemRow, mapItem } from './postgres-quotation-item-mapper';

export class PostgresQuotationItemRepository {
  async create(
    client: PoolClient,
    data: Omit<QuotationLineItemProps, 'id' | 'createdAt'>,
    id?: string,
  ): Promise<QuotationLineItem> {
    const itemId = id ?? randomUUID();
    const query = `
      INSERT INTO quotation_line_items (
        id, organization_id, quotation_version_id, parent_item_id, assembly_pricing_mode,
        sort_order, item_group, item_type, catalog_product_id, catalog_service_id,
        supplier_id, supplier_quotation_item_id, part_number, description, technical_tag,
        quantity, unit_of_measure, unit_cost, unit_selling_price, markup_percent,
        gross_margin_percent, line_discount_percent, discount_eligibility, allocated_project_discount,
        effective_selling_price, tax_code, tax_rate_percent, line_tax_amount, is_tax_exempt,
        tax_exemption_reason, line_total_selling_price, line_total_cost, is_optional, is_client_selected
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28,
        $29, $30, $31, $32, $33, $34
      ) RETURNING *
    `;
    const values = [
      itemId,
      data.organizationId,
      data.quotationVersionId,
      data.parentItemId ?? null,
      data.assemblyPricingMode,
      data.sortOrder,
      data.itemGroup,
      data.itemType,
      data.catalogProductId ?? null,
      data.catalogServiceId ?? null,
      data.supplierId ?? null,
      data.supplierQuotationItemId ?? null,
      data.partNumber,
      data.description,
      data.technicalTag ?? null,
      data.quantity,
      data.unitOfMeasure,
      data.unitCost,
      data.unitSellingPrice,
      data.markupPercent,
      data.grossMarginPercent,
      data.lineDiscountPercent,
      data.discountEligibility,
      data.allocatedProjectDiscount,
      data.effectiveSellingPrice,
      data.taxCode,
      data.taxRatePercent,
      data.lineTaxAmount,
      data.isTaxExempt,
      data.taxExemptionReason ?? null,
      data.lineTotalSellingPrice,
      data.lineTotalCost,
      data.isOptional,
      data.isClientSelected,
    ];
    const res = await client.query<ItemRow>(query, values);
    return mapItem(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<QuotationLineItem | null> {
    const query = `SELECT * FROM quotation_line_items WHERE id = $1`;
    const res = await client.query<ItemRow>(query, [id]);
    return res.rows[0] ? mapItem(res.rows[0]) : null;
  }

  async listByVersionId(client: PoolClient, versionId: string): Promise<QuotationLineItem[]> {
    const query = `SELECT * FROM quotation_line_items WHERE quotation_version_id = $1 ORDER BY sort_order ASC, created_at ASC`;
    const res = await client.query<ItemRow>(query, [versionId]);
    return res.rows.map(mapItem);
  }

  async update(
    client: PoolClient,
    id: string,
    data: Partial<
      Omit<QuotationLineItemProps, 'id' | 'organizationId' | 'quotationVersionId' | 'createdAt'>
    >,
  ): Promise<QuotationLineItem> {
    const fields: string[] = [];
    const values: unknown[] = [id];
    let idx = 2;

    const columnMap: Record<string, string> = {
      parentItemId: 'parent_item_id',
      assemblyPricingMode: 'assembly_pricing_mode',
      sortOrder: 'sort_order',
      itemGroup: 'item_group',
      itemType: 'item_type',
      catalogProductId: 'catalog_product_id',
      catalogServiceId: 'catalog_service_id',
      supplierId: 'supplier_id',
      supplierQuotationItemId: 'supplier_quotation_item_id',
      partNumber: 'part_number',
      description: 'description',
      technicalTag: 'technical_tag',
      quantity: 'quantity',
      unitOfMeasure: 'unit_of_measure',
      unitCost: 'unit_cost',
      unitSellingPrice: 'unit_selling_price',
      markupPercent: 'markup_percent',
      grossMarginPercent: 'gross_margin_percent',
      lineDiscountPercent: 'line_discount_percent',
      discountEligibility: 'discount_eligibility',
      allocatedProjectDiscount: 'allocated_project_discount',
      effectiveSellingPrice: 'effective_selling_price',
      taxCode: 'tax_code',
      taxRatePercent: 'tax_rate_percent',
      lineTaxAmount: 'line_tax_amount',
      isTaxExempt: 'is_tax_exempt',
      taxExemptionReason: 'tax_exemption_reason',
      lineTotalSellingPrice: 'line_total_selling_price',
      lineTotalCost: 'line_total_cost',
      isOptional: 'is_optional',
      isClientSelected: 'is_client_selected',
    };

    for (const [key, val] of Object.entries(data)) {
      const col = columnMap[key];
      if (col !== undefined && val !== undefined) {
        fields.push(`${col} = $${idx++}`);
        values.push(val);
      }
    }

    if (fields.length === 0) {
      const item = await this.findById(client, id);
      if (!item) {
        throw new Error(`Item ${id} not found`);
      }
      return item;
    }

    const query = `UPDATE quotation_line_items SET ${fields.join(', ')} WHERE id = $1 RETURNING *`;
    const res = await client.query<ItemRow>(query, values);
    return mapItem(res.rows[0]);
  }

  async delete(client: PoolClient, id: string): Promise<boolean> {
    const query = `DELETE FROM quotation_line_items WHERE id = $1`;
    const res = await client.query(query, [id]);
    return (res.rowCount ?? 0) > 0;
  }

  async deleteByVersionId(client: PoolClient, versionId: string): Promise<number> {
    const query = `DELETE FROM quotation_line_items WHERE quotation_version_id = $1`;
    const res = await client.query(query, [versionId]);
    return res.rowCount ?? 0;
  }
}

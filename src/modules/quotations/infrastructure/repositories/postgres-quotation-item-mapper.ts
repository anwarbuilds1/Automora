import {
  AssemblyPricingMode,
  DiscountEligibility,
  QuotationItemType,
  QuotationLineItem,
} from '../../domain/entities/quotation-line-item';

export interface ItemRow {
  id: string;
  organization_id: string;
  quotation_version_id: string;
  parent_item_id: string | null;
  assembly_pricing_mode: string;
  sort_order: number;
  item_group: string;
  item_type: string;
  catalog_product_id: string | null;
  catalog_service_id: string | null;
  supplier_id: string | null;
  supplier_quotation_item_id: string | null;
  part_number: string;
  description: string;
  technical_tag: string | null;
  quantity: string;
  unit_of_measure: string;
  unit_cost: string;
  unit_selling_price: string;
  markup_percent: string | null;
  gross_margin_percent: string | null;
  line_discount_percent: string;
  discount_eligibility: string;
  allocated_project_discount: string;
  effective_selling_price: string;
  tax_code: string;
  tax_rate_percent: string;
  line_tax_amount: string;
  is_tax_exempt: boolean;
  tax_exemption_reason: string | null;
  line_total_selling_price: string;
  line_total_cost: string;
  is_optional: boolean;
  is_client_selected: boolean;
  created_at: Date;
}

export function mapItem(row: ItemRow): QuotationLineItem {
  return new QuotationLineItem({
    id: row.id,
    organizationId: row.organization_id,
    quotationVersionId: row.quotation_version_id,
    parentItemId: row.parent_item_id,
    assemblyPricingMode: row.assembly_pricing_mode as AssemblyPricingMode,
    sortOrder: row.sort_order,
    itemGroup: row.item_group,
    itemType: row.item_type as QuotationItemType,
    catalogProductId: row.catalog_product_id,
    catalogServiceId: row.catalog_service_id,
    supplierId: row.supplier_id,
    supplierQuotationItemId: row.supplier_quotation_item_id,
    partNumber: row.part_number,
    description: row.description,
    technicalTag: row.technical_tag,
    quantity: row.quantity,
    unitOfMeasure: row.unit_of_measure,
    unitCost: row.unit_cost,
    unitSellingPrice: row.unit_selling_price,
    markupPercent: row.markup_percent,
    grossMarginPercent: row.gross_margin_percent,
    lineDiscountPercent: row.line_discount_percent,
    discountEligibility: row.discount_eligibility as DiscountEligibility,
    allocatedProjectDiscount: row.allocated_project_discount,
    effectiveSellingPrice: row.effective_selling_price,
    taxCode: row.tax_code,
    taxRatePercent: row.tax_rate_percent,
    lineTaxAmount: row.line_tax_amount,
    isTaxExempt: row.is_tax_exempt,
    taxExemptionReason: row.tax_exemption_reason,
    lineTotalSellingPrice: row.line_total_selling_price,
    lineTotalCost: row.line_total_cost,
    isOptional: row.is_optional,
    isClientSelected: row.is_client_selected,
    createdAt: row.created_at,
  });
}

import {
  PricingMode,
  QuotationVersion,
  QuotationVersionStatus,
  TaxTreatment,
} from '../../domain/entities/quotation-version';

export interface VersionRow {
  id: string;
  organization_id: string;
  quotation_id: string;
  version_number: number;
  status: string;
  currency: string;
  exchange_rate: string;
  exchange_rate_buffer_percent: string;
  change_reason: string | null;
  previous_version_id: string | null;
  source_enquiry_review_id: string | null;
  pricing_mode: string;
  tax_treatment: string;
  target_gross_margin_percent: string;
  target_markup_percent: string;
  project_discount_percent: string;
  project_discount_amount: string;
  outbound_freight: string;
  validity_days: number;
  valid_until: Date;
  payment_terms: string | null;
  delivery_terms: string | null;
  warranty_terms: string | null;
  base_subtotal: string;
  optional_items_subtotal: string;
  base_taxes: string;
  optional_items_taxes: string;
  base_grand_total: string;
  combined_indicative_total: string;
  total_cost: string;
  true_gross_profit: string;
  true_gross_margin_percent: string | null;
  true_markup_percent: string | null;
  technical_scope_snapshot: Record<string, unknown>;
  commercial_terms_snapshot: Record<string, unknown>;
  financial_calculation_snapshot: Record<string, unknown>;
  approval_proof_digest: string | null;
  approval_proof: Record<string, unknown> | null;
  created_by: string | null;
  created_at: Date;
  approved_by: string | null;
  approved_at: Date | null;
}

export function mapVersion(row: VersionRow): QuotationVersion {
  return new QuotationVersion({
    id: row.id,
    organizationId: row.organization_id,
    quotationId: row.quotation_id,
    versionNumber: row.version_number,
    status: row.status as QuotationVersionStatus,
    currency: row.currency,
    exchangeRate: row.exchange_rate,
    exchangeRateBufferPercent: row.exchange_rate_buffer_percent,
    changeReason: row.change_reason,
    previousVersionId: row.previous_version_id,
    sourceEnquiryReviewId: row.source_enquiry_review_id,
    pricingMode: row.pricing_mode as PricingMode,
    taxTreatment: row.tax_treatment as TaxTreatment,
    targetGrossMarginPercent: row.target_gross_margin_percent,
    targetMarkupPercent: row.target_markup_percent,
    projectDiscountPercent: row.project_discount_percent,
    projectDiscountAmount: row.project_discount_amount,
    outboundFreight: row.outbound_freight,
    validityDays: row.validity_days,
    validUntil: row.valid_until,
    paymentTerms: row.payment_terms,
    deliveryTerms: row.delivery_terms,
    warrantyTerms: row.warranty_terms,
    baseSubtotal: row.base_subtotal,
    optionalItemsSubtotal: row.optional_items_subtotal,
    baseTaxes: row.base_taxes,
    optionalItemsTaxes: row.optional_items_taxes,
    baseGrandTotal: row.base_grand_total,
    combinedIndicativeTotal: row.combined_indicative_total,
    totalCost: row.total_cost,
    trueGrossProfit: row.true_gross_profit,
    trueGrossMarginPercent: row.true_gross_margin_percent,
    trueMarkupPercent: row.true_markup_percent,
    technicalScopeSnapshot: row.technical_scope_snapshot ?? {},
    commercialTermsSnapshot: row.commercial_terms_snapshot ?? {},
    financialCalculationSnapshot: row.financial_calculation_snapshot ?? {},
    approvalProofDigest: row.approval_proof_digest,
    approvalProof: row.approval_proof,
    createdBy: row.created_by,
    createdAt: row.created_at,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
  });
}

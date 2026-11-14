import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';
import {
  QuotationVersion,
  QuotationVersionProps,
  QuotationVersionStatus,
} from '../../domain/entities/quotation-version';
import { mapVersion, VersionRow } from './postgres-quotation-version-mapper';

export class PostgresQuotationVersionRepository {
  async create(
    client: PoolClient,
    data: Omit<QuotationVersionProps, 'id' | 'createdAt'>,
    id?: string,
  ): Promise<QuotationVersion> {
    const vId = id ?? randomUUID();
    const query = `
      INSERT INTO quotation_versions (
        id, organization_id, quotation_id, version_number, status,
        currency, exchange_rate, exchange_rate_buffer_percent, change_reason,
        previous_version_id, source_enquiry_review_id, pricing_mode, tax_treatment,
        target_gross_margin_percent, target_markup_percent, project_discount_percent,
        project_discount_amount, outbound_freight, validity_days, valid_until,
        payment_terms, delivery_terms, warranty_terms, base_subtotal, optional_items_subtotal,
        base_taxes, optional_items_taxes, base_grand_total, combined_indicative_total,
        total_cost, true_gross_profit, true_gross_margin_percent, true_markup_percent,
        technical_scope_snapshot, commercial_terms_snapshot, financial_calculation_snapshot,
        approval_proof_digest, approval_proof, created_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28,
        $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39
      ) RETURNING *
    `;
    const values = [
      vId,
      data.organizationId,
      data.quotationId,
      data.versionNumber,
      data.status,
      data.currency,
      data.exchangeRate,
      data.exchangeRateBufferPercent,
      data.changeReason ?? null,
      data.previousVersionId ?? null,
      data.sourceEnquiryReviewId ?? null,
      data.pricingMode,
      data.taxTreatment,
      data.targetGrossMarginPercent,
      data.targetMarkupPercent,
      data.projectDiscountPercent,
      data.projectDiscountAmount,
      data.outboundFreight,
      data.validityDays,
      data.validUntil,
      data.paymentTerms ?? null,
      data.deliveryTerms ?? null,
      data.warrantyTerms ?? null,
      data.baseSubtotal,
      data.optionalItemsSubtotal,
      data.baseTaxes,
      data.optionalItemsTaxes,
      data.baseGrandTotal,
      data.combinedIndicativeTotal,
      data.totalCost,
      data.trueGrossProfit,
      data.trueGrossMarginPercent,
      data.trueMarkupPercent,
      JSON.stringify(data.technicalScopeSnapshot),
      JSON.stringify(data.commercialTermsSnapshot),
      JSON.stringify(data.financialCalculationSnapshot),
      data.approvalProofDigest ?? null,
      data.approvalProof ? JSON.stringify(data.approvalProof) : null,
      data.createdBy ?? null,
    ];
    const res = await client.query<VersionRow>(query, values);
    return mapVersion(res.rows[0]);
  }

  async findById(client: PoolClient, id: string): Promise<QuotationVersion | null> {
    const query = `SELECT * FROM quotation_versions WHERE id = $1`;
    const res = await client.query<VersionRow>(query, [id]);
    return res.rows[0] ? mapVersion(res.rows[0]) : null;
  }

  async findByVersionNumber(
    client: PoolClient,
    quotationId: string,
    versionNumber: number,
  ): Promise<QuotationVersion | null> {
    const query = `SELECT * FROM quotation_versions WHERE quotation_id = $1 AND version_number = $2`;
    const res = await client.query<VersionRow>(query, [quotationId, versionNumber]);
    return res.rows[0] ? mapVersion(res.rows[0]) : null;
  }

  async listByQuotationId(client: PoolClient, quotationId: string): Promise<QuotationVersion[]> {
    const query = `SELECT * FROM quotation_versions WHERE quotation_id = $1 ORDER BY version_number ASC`;
    const res = await client.query<VersionRow>(query, [quotationId]);
    return res.rows.map(mapVersion);
  }

  async updateCalculations(
    client: PoolClient,
    id: string,
    data: {
      baseSubtotal: string;
      optionalItemsSubtotal: string;
      baseTaxes: string;
      optionalItemsTaxes: string;
      baseGrandTotal: string;
      combinedIndicativeTotal: string;
      totalCost: string;
      trueGrossProfit: string;
      trueGrossMarginPercent: string | null;
      trueMarkupPercent: string | null;
      financialCalculationSnapshot: Record<string, unknown>;
    },
  ): Promise<QuotationVersion> {
    const query = `
      UPDATE quotation_versions
      SET base_subtotal = $2,
          optional_items_subtotal = $3,
          base_taxes = $4,
          optional_items_taxes = $5,
          base_grand_total = $6,
          combined_indicative_total = $7,
          total_cost = $8,
          true_gross_profit = $9,
          true_gross_margin_percent = $10,
          true_markup_percent = $11,
          financial_calculation_snapshot = $12
      WHERE id = $1
      RETURNING *
    `;
    const values = [
      id,
      data.baseSubtotal,
      data.optionalItemsSubtotal,
      data.baseTaxes,
      data.optionalItemsTaxes,
      data.baseGrandTotal,
      data.combinedIndicativeTotal,
      data.totalCost,
      data.trueGrossProfit,
      data.trueGrossMarginPercent,
      data.trueMarkupPercent,
      JSON.stringify(data.financialCalculationSnapshot),
    ];
    const res = await client.query<VersionRow>(query, values);
    return mapVersion(res.rows[0]);
  }

  async updateStatus(
    client: PoolClient,
    id: string,
    status: QuotationVersionStatus,
  ): Promise<QuotationVersion> {
    const query = `UPDATE quotation_versions SET status = $2 WHERE id = $1 RETURNING *`;
    const res = await client.query<VersionRow>(query, [id, status]);
    return mapVersion(res.rows[0]);
  }

  async applyApprovalProof(
    client: PoolClient,
    id: string,
    digest: string,
    proof: Record<string, unknown>,
    approvedBy: string,
  ): Promise<QuotationVersion> {
    const query = `
      UPDATE quotation_versions
      SET status = 'APPROVED',
          approval_proof_digest = $2,
          approval_proof = $3,
          approved_by = $4,
          approved_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;
    const res = await client.query<VersionRow>(query, [
      id,
      digest,
      JSON.stringify(proof),
      approvedBy,
    ]);
    return mapVersion(res.rows[0]);
  }
}

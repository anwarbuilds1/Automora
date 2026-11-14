import { QuotationVersion, QuotationVersionProps } from '../../domain/entities/quotation-version';
import { BranchRevisionDto } from '../dtos/revision-dtos';

export class QuotationRevisionHelper {
  static buildBranchVersionProps(
    tenantId: string,
    actorId: string,
    quotationId: string,
    nextVersionNumber: number,
    activeVersion: QuotationVersion,
    validated: BranchRevisionDto,
    validUntil: Date,
    validityDays: number,
  ): Omit<QuotationVersionProps, 'id' | 'createdAt'> {
    return {
      organizationId: tenantId,
      quotationId,
      versionNumber: nextVersionNumber,
      status: 'DRAFT',
      currency: validated.currency ?? activeVersion.currency,
      exchangeRate: validated.exchangeRate ?? activeVersion.exchangeRate,
      exchangeRateBufferPercent: activeVersion.exchangeRateBufferPercent,
      changeReason: validated.changeReason,
      previousVersionId: activeVersion.id,
      sourceEnquiryReviewId: activeVersion.sourceEnquiryReviewId,
      pricingMode: validated.pricingMode ?? activeVersion.pricingMode,
      taxTreatment: validated.taxTreatment ?? activeVersion.taxTreatment,
      targetGrossMarginPercent:
        validated.targetGrossMarginPercent ?? activeVersion.targetGrossMarginPercent,
      targetMarkupPercent: validated.targetMarkupPercent ?? activeVersion.targetMarkupPercent,
      projectDiscountPercent:
        validated.projectDiscountPercent ?? activeVersion.projectDiscountPercent,
      projectDiscountAmount: validated.projectDiscountAmount ?? activeVersion.projectDiscountAmount,
      outboundFreight: validated.outboundFreight ?? activeVersion.outboundFreight,
      validityDays,
      validUntil,
      paymentTerms: validated.paymentTerms ?? activeVersion.paymentTerms,
      deliveryTerms: validated.deliveryTerms ?? activeVersion.deliveryTerms,
      warrantyTerms: validated.warrantyTerms ?? activeVersion.warrantyTerms,
      baseSubtotal: '0.0000',
      optionalItemsSubtotal: '0.0000',
      baseTaxes: '0.0000',
      optionalItemsTaxes: '0.0000',
      baseGrandTotal: '0.0000',
      combinedIndicativeTotal: '0.0000',
      totalCost: '0.0000',
      trueGrossProfit: '0.0000',
      trueGrossMarginPercent: null,
      trueMarkupPercent: null,
      technicalScopeSnapshot: activeVersion.technicalScopeSnapshot,
      commercialTermsSnapshot: activeVersion.commercialTermsSnapshot,
      financialCalculationSnapshot: {},
      approvalProofDigest: null,
      approvalProof: null,
      createdBy: actorId,
      approvedBy: null,
      approvedAt: null,
    };
  }
}

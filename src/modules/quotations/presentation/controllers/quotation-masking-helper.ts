import { TenantRequest } from '../../../organization';
import { QuotationLineItem } from '../../domain/entities/quotation-line-item';
import { QuotationVersion } from '../../domain/entities/quotation-version';
import { FinancialVariance } from '../../domain/services/revision-diff-engine';

export class QuotationMaskingHelper {
  static hasCostMarginAccess(req: TenantRequest): boolean {
    if (!req.tenant) {
      return false;
    }
    if (req.tenant.roles.includes('ORG_ADMIN')) {
      return true;
    }
    return req.tenant.permissions.includes('quotation:read_cost_margin');
  }

  static maskItem(item: QuotationLineItem, hasAccess: boolean): Record<string, unknown> {
    if (hasAccess) {
      return { ...item };
    }

    return {
      id: item.id,
      organizationId: item.organizationId,
      quotationVersionId: item.quotationVersionId,
      parentItemId: item.parentItemId,
      assemblyPricingMode: item.assemblyPricingMode,
      sortOrder: item.sortOrder,
      itemGroup: item.itemGroup,
      itemType: item.itemType,
      catalogProductId: item.catalogProductId,
      catalogServiceId: item.catalogServiceId,
      supplierId: null,
      supplierQuotationItemId: null,
      partNumber: item.partNumber,
      description: item.description,
      technicalTag: item.technicalTag,
      quantity: item.quantity,
      unitOfMeasure: item.unitOfMeasure,
      unitSellingPrice: item.unitSellingPrice,
      lineDiscountPercent: item.lineDiscountPercent,
      discountEligibility: item.discountEligibility,
      allocatedProjectDiscount: item.allocatedProjectDiscount,
      effectiveSellingPrice: item.effectiveSellingPrice,
      taxCode: item.taxCode,
      taxRatePercent: item.taxRatePercent,
      lineTaxAmount: item.lineTaxAmount,
      isTaxExempt: item.isTaxExempt,
      taxExemptionReason: item.taxExemptionReason,
      lineTotalSellingPrice: item.lineTotalSellingPrice,
      isOptional: item.isOptional,
      isClientSelected: item.isClientSelected,
      createdAt: item.createdAt,
    };
  }

  static maskVersion(version: QuotationVersion, hasAccess: boolean): Record<string, unknown> {
    if (hasAccess) {
      return { ...version };
    }

    const {
      totalCost: _totalCost,
      trueGrossProfit: _trueGrossProfit,
      trueGrossMarginPercent: _trueGrossMarginPercent,
      trueMarkupPercent: _trueMarkupPercent,
      targetGrossMarginPercent: _targetGrossMarginPercent,
      targetMarkupPercent: _targetMarkupPercent,
      financialCalculationSnapshot,
      ...safeFields
    } = version;

    const safeSnapshot = financialCalculationSnapshot ? { ...financialCalculationSnapshot } : {};
    delete safeSnapshot.costBreakdown;
    delete safeSnapshot.profitability;
    delete safeSnapshot.targetGrossMarginPercent;
    delete safeSnapshot.targetMarkupPercent;

    return {
      ...safeFields,
      targetGrossMarginPercent: null,
      targetMarkupPercent: null,
      financialCalculationSnapshot: safeSnapshot,
    };
  }

  static maskFinancialVariance(
    variance: FinancialVariance,
    hasAccess: boolean,
  ): Record<string, unknown> {
    if (hasAccess) {
      return { ...variance };
    }

    return {
      previousGrandTotal: variance.previousGrandTotal,
      currentGrandTotal: variance.currentGrandTotal,
      grandTotalDelta: variance.grandTotalDelta,
      previousTotalCost: null,
      currentTotalCost: null,
      totalCostDelta: null,
      previousGrossMarginPercent: null,
      currentGrossMarginPercent: null,
      grossMarginPercentDelta: null,
    };
  }
}

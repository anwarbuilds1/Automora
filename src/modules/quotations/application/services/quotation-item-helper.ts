import { QuotationLineItem } from '../../domain/entities/quotation-line-item';
import { CalculatorItemInput } from '../../domain/services/financial-calculator-types';

export class QuotationItemHelper {
  static mapEntityToInput(it: QuotationLineItem): CalculatorItemInput {
    return {
      id: it.id,
      itemGroup: it.itemGroup,
      itemType: it.itemType,
      parentItemId: it.parentItemId,
      assemblyPricingMode: it.assemblyPricingMode,
      sortOrder: it.sortOrder,
      partNumber: it.partNumber,
      description: it.description,
      technicalTag: it.technicalTag,
      quantity: it.quantity,
      unitOfMeasure: it.unitOfMeasure,
      unitCost: it.unitCost,
      unitSellingPrice: it.unitSellingPrice,
      markupPercent: it.markupPercent,
      grossMarginPercent: it.grossMarginPercent,
      lineDiscountPercent: it.lineDiscountPercent,
      discountEligibility: it.discountEligibility,
      taxCode: it.taxCode,
      taxRatePercent: it.taxRatePercent,
      isTaxExempt: it.isTaxExempt,
      taxExemptionReason: it.taxExemptionReason,
      isOptional: it.isOptional,
      isClientSelected: it.isClientSelected,
      catalogProductId: it.catalogProductId,
      catalogServiceId: it.catalogServiceId,
      supplierId: it.supplierId,
      supplierQuotationItemId: it.supplierQuotationItemId,
    };
  }
}

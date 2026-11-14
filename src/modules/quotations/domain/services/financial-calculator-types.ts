import {
  AssemblyPricingMode,
  DiscountEligibility,
  QuotationItemType,
} from '../entities/quotation-line-item';
import { PricingMode, TaxTreatment } from '../entities/quotation-version';

export interface CalculatorItemInput {
  id?: string;
  itemGroup: string;
  itemType: QuotationItemType;
  parentItemId?: string | null;
  assemblyPricingMode?: AssemblyPricingMode;
  sortOrder?: number;
  partNumber: string;
  description: string;
  technicalTag?: string | null;
  quantity: string;
  unitOfMeasure?: string;
  unitCost: string;
  unitSellingPrice?: string;
  markupPercent?: string | null;
  grossMarginPercent?: string | null;
  lineDiscountPercent?: string;
  discountEligibility?: DiscountEligibility;
  taxCode?: string;
  taxRatePercent?: string;
  isTaxExempt?: boolean;
  taxExemptionReason?: string | null;
  isOptional?: boolean;
  isClientSelected?: boolean;
  catalogProductId?: string | null;
  catalogServiceId?: string | null;
  supplierId?: string | null;
  supplierQuotationItemId?: string | null;
}

export interface CalculatedItemOutput {
  id?: string;
  sortOrder: number;
  itemGroup: string;
  itemType: QuotationItemType;
  parentItemId: string | null;
  assemblyPricingMode: AssemblyPricingMode;
  partNumber: string;
  description: string;
  technicalTag: string | null;
  quantity: string;
  unitOfMeasure: string;
  unitCost: string;
  unitSellingPrice: string;
  markupPercent: string | null;
  grossMarginPercent: string | null;
  lineDiscountPercent: string;
  discountEligibility: DiscountEligibility;
  allocatedProjectDiscount: string;
  effectiveSellingPrice: string;
  taxCode: string;
  taxRatePercent: string;
  lineTaxAmount: string;
  isTaxExempt: boolean;
  taxExemptionReason: string | null;
  lineTotalSellingPrice: string;
  lineTotalCost: string;
  isOptional: boolean;
  isClientSelected: boolean;
  catalogProductId: string | null;
  catalogServiceId: string | null;
  supplierId: string | null;
  supplierQuotationItemId: string | null;
}

export interface CalculatorVersionInput {
  currency?: string;
  currencyDecimals?: number;
  exchangeRate?: string;
  pricingMode: PricingMode;
  taxTreatment: TaxTreatment;
  targetGrossMarginPercent?: string;
  targetMarkupPercent?: string;
  projectDiscountPercent?: string;
  projectDiscountAmount?: string;
  outboundFreight?: string;
}

export interface CalculationResult {
  items: CalculatedItemOutput[];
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
  allocatedProjectDiscountTotal: string;
  financialCalculationSnapshot: Record<string, unknown>;
}

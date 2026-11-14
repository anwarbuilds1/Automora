export type SupplierQuotationStatus = 'ACTIVE' | 'EXPIRED' | 'SUPERSEDED' | 'REJECTED';

export interface SupplierQuotation {
  id: string;
  organizationId: string;
  supplierId: string;
  quotationReferenceNumber: string;
  revisionNumber: number;
  previousQuotationId: string | null;
  enquiryReference: string | null;
  validUntil: string; // YYYY-MM-DD
  currency: string;
  paymentTerms: string | null;
  status: SupplierQuotationStatus;
  storageReference: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  isExpired?: boolean;
}

export interface SupplierQuotationItem {
  id: string;
  organizationId: string;
  supplierQuotationId: string;
  catalogProductId: string | null;
  partNumber: string;
  description: string;
  quantity: string;
  unitCost: string;
  discountPercent: string;
  netUnitCost: string;
  leadTimeDays: number | null;
  notes: string | null;
  createdAt: Date;
}

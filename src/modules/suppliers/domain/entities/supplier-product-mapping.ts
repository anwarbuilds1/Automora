export interface SupplierProductMapping {
  id: string;
  organizationId: string;
  supplierId: string;
  catalogProductId: string;
  supplierPartNumber: string | null;
  standardDiscountPercent: string;
  standardLeadTimeDays: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

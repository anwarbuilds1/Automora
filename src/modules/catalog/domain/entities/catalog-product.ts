export interface CatalogProduct {
  id: string;
  organizationId: string;
  categoryId: string | null;
  sku: string;
  name: string;
  category: string;
  manufacturer: string;
  modelSeries: string | null;
  partNumber: string;
  technicalDescription: string | null;
  unitOfMeasure: string;
  standardListPrice: string;
  currency: string;
  specifications: Record<string, unknown>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface ProductPriceHistory {
  id: string;
  organizationId: string;
  productId: string;
  previousPrice: string;
  newPrice: string;
  currency: string;
  changeReason: string | null;
  changedBy: string | null;
  effectiveDate: Date;
  createdAt: Date;
}

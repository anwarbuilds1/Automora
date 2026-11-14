export interface CatalogCategory {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  description: string | null;
  parentCategoryId: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type SupplierEntityType = 'SUPPLIER' | 'SUPPLIER_QUOTATION';

export interface SupplierActivity {
  id: string;
  organizationId: string;
  entityType: SupplierEntityType;
  entityId: string;
  activityType: string;
  actorId: string | null;
  description: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

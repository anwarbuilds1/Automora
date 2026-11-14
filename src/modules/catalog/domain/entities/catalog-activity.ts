export type CatalogEntityType = 'PRODUCT' | 'SERVICE' | 'CATEGORY';

export interface CatalogActivity {
  id: string;
  organizationId: string;
  entityType: CatalogEntityType;
  entityId: string;
  activityType: string;
  actorId: string | null;
  description: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

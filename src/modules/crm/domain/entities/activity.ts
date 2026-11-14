export type CrmEntityType = 'CUSTOMER' | 'CONTACT' | 'LEAD' | 'FOLLOW_UP';

export type CrmActivityType =
  | 'customer:created'
  | 'customer:updated'
  | 'customer:deleted'
  | 'contact:added'
  | 'contact:updated'
  | 'lead:created'
  | 'lead:updated'
  | 'lead:assigned'
  | 'lead:status_changed'
  | 'follow_up:scheduled'
  | 'follow_up:completed'
  | 'follow_up:cancelled';

export interface CrmActivity {
  id: string;
  organizationId: string;
  entityType: CrmEntityType;
  entityId: string;
  actorId?: string | null;
  activityType: CrmActivityType | string;
  description: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export type FollowUpStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED' | 'OVERDUE';

export type FollowUpType = 'CALL' | 'EMAIL' | 'IN_PERSON_MEETING' | 'ONLINE_MEETING' | 'SITE_VISIT';

export interface FollowUp {
  id: string;
  organizationId: string;
  leadId: string;
  scheduledAt: Date;
  assignedTo?: string | null;
  followUpType: FollowUpType;
  notes?: string | null;
  outcome?: string | null;
  status: FollowUpStatus;
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

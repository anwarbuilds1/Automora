export type ClarificationStatus = 'OPEN' | 'ANSWERED' | 'RESOLVED' | 'CLOSED';

export interface EnquiryClarification {
  id: string;
  organizationId: string;
  enquiryId: string;
  requirementId?: string | null;
  question: string;
  raisedBy: string;
  assignedTo?: string | null;
  customerResponse?: string | null;
  status: ClarificationStatus;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

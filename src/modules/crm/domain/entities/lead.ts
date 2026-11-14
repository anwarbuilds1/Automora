import { DomainError } from '../../../../shared/errors/domain-error';

export type LeadPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type LeadStatus =
  'NEW' | 'CONTACTED' | 'NURTURING' | 'QUALIFIED' | 'DISQUALIFIED' | 'CONVERTED';

export type LeadSource =
  'MANUAL' | 'WEBSITE' | 'EMAIL' | 'EXHIBITION' | 'REFERRAL' | 'PARTNER' | 'COLD_OUTREACH';

export interface Lead {
  id: string;
  organizationId: string;
  title: string;
  source: LeadSource;
  customerId?: string | null;
  contactId?: string | null;
  companyName?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  description?: string | null;
  requirements?: string | null;
  assignedTo?: string | null;
  priority: LeadPriority;
  status: LeadStatus;
  estimatedValue?: number | null;
  currency: string;
  nextFollowUpAt?: Date | null;
  lostReason?: string | null;
  disqualifiedAt?: Date | null;
  convertedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

const VALID_TRANSITIONS: Record<LeadStatus, readonly LeadStatus[]> = {
  NEW: ['CONTACTED', 'DISQUALIFIED'],
  CONTACTED: ['NURTURING', 'QUALIFIED', 'DISQUALIFIED'],
  NURTURING: ['CONTACTED', 'DISQUALIFIED'],
  QUALIFIED: ['CONVERTED', 'DISQUALIFIED'],
  DISQUALIFIED: [],
  CONVERTED: [],
};

export function validateLeadTransition(
  currentStatus: LeadStatus,
  targetStatus: LeadStatus,
  options?: { lostReason?: string },
): void {
  if (currentStatus === targetStatus) {
    return;
  }

  const allowed = VALID_TRANSITIONS[currentStatus];
  if (!allowed || !allowed.includes(targetStatus)) {
    throw new DomainError(
      `Invalid lead status transition from '${currentStatus}' to '${targetStatus}'.`,
    );
  }

  if (targetStatus === 'DISQUALIFIED') {
    if (!options?.lostReason || options.lostReason.trim().length === 0) {
      throw new DomainError(
        'A disqualification reason (lostReason) is required when marking a lead as DISQUALIFIED.',
      );
    }
  }
}

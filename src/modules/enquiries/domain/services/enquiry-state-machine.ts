import { DomainError } from '../../../../shared/errors/domain-error';
import { EnquiryStatus } from '../entities/enquiry';

const VALID_TRANSITIONS: Record<EnquiryStatus, readonly EnquiryStatus[]> = {
  RECEIVED: ['UNDER_REVIEW', 'ON_HOLD', 'TECHNICALLY_REJECTED', 'CLOSED'],
  UNDER_REVIEW: [
    'CLARIFICATION_REQUIRED',
    'TECHNICALLY_ACCEPTED',
    'TECHNICALLY_REJECTED',
    'ON_HOLD',
  ],
  CLARIFICATION_REQUIRED: ['UNDER_REVIEW', 'ON_HOLD', 'TECHNICALLY_REJECTED'],
  TECHNICALLY_ACCEPTED: ['QUOTATION_READY', 'UNDER_REVIEW', 'ON_HOLD'],
  TECHNICALLY_REJECTED: ['CLOSED'],
  ON_HOLD: ['RECEIVED', 'UNDER_REVIEW', 'CLOSED'],
  QUOTATION_READY: ['CLOSED', 'UNDER_REVIEW'],
  CLOSED: [],
};

export function validateEnquiryTransition(
  currentStatus: EnquiryStatus,
  targetStatus: EnquiryStatus,
  options?: {
    rejectionReason?: string;
    hasAcceptedReview?: boolean;
  },
): void {
  if (currentStatus === targetStatus) {
    return;
  }

  const allowed = VALID_TRANSITIONS[currentStatus];
  if (!allowed || !allowed.includes(targetStatus)) {
    throw new DomainError(
      `Invalid enquiry status transition from '${currentStatus}' to '${targetStatus}'.`,
    );
  }

  if (targetStatus === 'QUOTATION_READY') {
    if (!options?.hasAcceptedReview) {
      throw new DomainError(
        'An enquiry cannot become QUOTATION_READY without an accepted technical review.',
      );
    }
  }

  if (targetStatus === 'TECHNICALLY_REJECTED') {
    if (!options?.rejectionReason || options.rejectionReason.trim().length === 0) {
      throw new DomainError(
        'A rejection reason is required when technically rejecting an enquiry.',
      );
    }
  }
}

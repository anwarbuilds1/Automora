export type ReviewStatus = 'IN_PROGRESS' | 'ACCEPTED' | 'REJECTED' | 'CLARIFICATION_REQUIRED';

export type ReviewOutcome = 'ACCEPTED' | 'REJECTED' | 'CLARIFICATION_REQUESTED';

export type FeasibilityAssessment = 'FEASIBLE' | 'FEASIBLE_WITH_DEVIATIONS' | 'NOT_FEASIBLE';

export interface TechnicalReview {
  id: string;
  organizationId: string;
  enquiryId: string;
  reviewerId: string;
  reviewStatus: ReviewStatus;
  technicalObservations?: string | null;
  feasibilityAssessment: FeasibilityAssessment;
  missingInformation?: string | null;
  reviewDate: Date;
  outcome?: ReviewOutcome | null;
  createdAt: Date;
  updatedAt: Date;
}

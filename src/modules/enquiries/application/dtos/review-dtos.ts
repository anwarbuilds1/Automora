import { z } from 'zod';

export const reviewStatusSchema = z.enum([
  'IN_PROGRESS',
  'ACCEPTED',
  'REJECTED',
  'CLARIFICATION_REQUIRED',
]);

export const reviewOutcomeSchema = z.enum(['ACCEPTED', 'REJECTED', 'CLARIFICATION_REQUESTED']);

export const feasibilityAssessmentSchema = z.enum([
  'FEASIBLE',
  'FEASIBLE_WITH_DEVIATIONS',
  'NOT_FEASIBLE',
]);

export const recordReviewOutcomeSchema = z.object({
  reviewStatus: reviewStatusSchema.default('ACCEPTED'),
  feasibilityAssessment: feasibilityAssessmentSchema,
  outcome: reviewOutcomeSchema,
  technicalObservations: z.string().optional(),
  missingInformation: z.string().optional(),
});

export type RecordReviewOutcomeDto = z.infer<typeof recordReviewOutcomeSchema>;

import { z } from 'zod';

export const clarificationStatusSchema = z.enum(['OPEN', 'ANSWERED', 'RESOLVED', 'CLOSED']);

export const raiseClarificationSchema = z.object({
  question: z.string().min(1, 'Clarification question or missing requirement is required'),
  requirementId: z.string().uuid().optional(),
  assignedTo: z.string().uuid().optional(),
});

export const respondClarificationSchema = z.object({
  customerResponse: z.string().min(1, 'Customer response is required'),
  status: clarificationStatusSchema.default('RESOLVED'),
});

export type RaiseClarificationDto = z.infer<typeof raiseClarificationSchema>;
export type RespondClarificationDto = z.infer<typeof respondClarificationSchema>;

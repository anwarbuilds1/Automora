import { z } from 'zod';

export const leadSourceSchema = z.enum([
  'MANUAL',
  'WEBSITE',
  'EMAIL',
  'EXHIBITION',
  'REFERRAL',
  'PARTNER',
  'COLD_OUTREACH',
]);

export const leadPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

export const leadStatusSchema = z.enum([
  'NEW',
  'CONTACTED',
  'NURTURING',
  'QUALIFIED',
  'DISQUALIFIED',
  'CONVERTED',
]);

export const followUpTypeSchema = z.enum([
  'CALL',
  'EMAIL',
  'IN_PERSON_MEETING',
  'ONLINE_MEETING',
  'SITE_VISIT',
]);

export const createLeadSchema = z.object({
  title: z.string().min(1, 'Lead title is required').max(255),
  source: leadSourceSchema.default('MANUAL'),
  customerId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  companyName: z.string().max(255).optional(),
  contactName: z.string().max(255).optional(),
  contactEmail: z.string().email('Invalid email').optional(),
  contactPhone: z.string().max(50).optional(),
  description: z.string().optional(),
  requirements: z.string().optional(),
  assignedTo: z.string().uuid().optional(),
  priority: leadPrioritySchema.default('MEDIUM'),
  estimatedValue: z.number().positive().optional(),
  currency: z.string().length(3).default('USD'),
  nextFollowUpAt: z.coerce.date().optional(),
});

export const updateLeadSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  source: leadSourceSchema.optional(),
  customerId: z.string().uuid().nullable().optional(),
  contactId: z.string().uuid().nullable().optional(),
  companyName: z.string().max(255).nullable().optional(),
  contactName: z.string().max(255).nullable().optional(),
  contactEmail: z.string().email().nullable().optional(),
  contactPhone: z.string().max(50).nullable().optional(),
  description: z.string().nullable().optional(),
  requirements: z.string().nullable().optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  priority: leadPrioritySchema.optional(),
  estimatedValue: z.number().positive().nullable().optional(),
  currency: z.string().length(3).optional(),
  nextFollowUpAt: z.coerce.date().nullable().optional(),
});

export const transitionLeadStatusSchema = z.object({
  status: leadStatusSchema,
  lostReason: z.string().optional(),
});

export const assignLeadSchema = z.object({
  assignedTo: z.string().uuid('Invalid membership UUID for assignment'),
});

export const scheduleFollowUpSchema = z.object({
  scheduledAt: z.coerce.date({ required_error: 'Scheduled date/time is required' }),
  assignedTo: z.string().uuid().optional(),
  followUpType: followUpTypeSchema.default('CALL'),
  notes: z.string().optional(),
});

export const completeFollowUpSchema = z.object({
  outcome: z.string().min(1, 'Outcome details are required to complete a follow-up'),
  notes: z.string().optional(),
  nextFollowUpAt: z.coerce.date().optional(),
});

export type CreateLeadDto = z.infer<typeof createLeadSchema>;
export type UpdateLeadDto = z.infer<typeof updateLeadSchema>;
export type TransitionLeadStatusDto = z.infer<typeof transitionLeadStatusSchema>;
export type AssignLeadDto = z.infer<typeof assignLeadSchema>;
export type ScheduleFollowUpDto = z.infer<typeof scheduleFollowUpSchema>;
export type CompleteFollowUpDto = z.infer<typeof completeFollowUpSchema>;

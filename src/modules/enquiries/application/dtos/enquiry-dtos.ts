import { z } from 'zod';

export const enquiryPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);

export const enquiryStatusSchema = z.enum([
  'RECEIVED',
  'UNDER_REVIEW',
  'CLARIFICATION_REQUIRED',
  'TECHNICALLY_ACCEPTED',
  'TECHNICALLY_REJECTED',
  'ON_HOLD',
  'QUOTATION_READY',
  'CLOSED',
]);

export const enquirySourceSchema = z.enum([
  'DIRECT',
  'EMAIL',
  'PORTAL',
  'TENDER_PORTAL',
  'EXISTING_CUSTOMER',
  'LEAD_CONVERSION',
]);

export const plantSiteInfoSchema = z
  .object({
    plantName: z.string().optional(),
    location: z.string().optional(),
    ambientTemperature: z.string().optional(),
    hazardousAreaZone: z.string().optional(),
    powerSupply: z.string().optional(),
    environmentalConstraints: z.string().optional(),
  })
  .passthrough();

export const createEnquirySchema = z.object({
  enquiryNumber: z.string().min(1).max(100).optional(),
  customerId: z.string().uuid('Customer ID must be a valid UUID'),
  contactId: z.string().uuid('Contact ID must be a valid UUID').optional(),
  leadId: z.string().uuid('Lead ID must be a valid UUID').optional(),
  source: enquirySourceSchema.default('DIRECT'),
  title: z.string().min(1, 'Enquiry title is required').max(255),
  description: z.string().optional(),
  applicationType: z.string().max(100).optional(),
  plantSiteInfo: plantSiteInfoSchema.default({}),
  priority: enquiryPrioritySchema.default('MEDIUM'),
  receivedDate: z.coerce.date().default(() => new Date()),
  requiredDeliveryDate: z.coerce.date().optional(),
  salesOwnerId: z.string().uuid().optional(),
  technicalReviewerId: z.string().uuid().optional(),
});

export const updateEnquirySchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
  applicationType: z.string().max(100).nullable().optional(),
  plantSiteInfo: plantSiteInfoSchema.optional(),
  priority: enquiryPrioritySchema.optional(),
  requiredDeliveryDate: z.coerce.date().nullable().optional(),
  contactId: z.string().uuid().nullable().optional(),
  leadId: z.string().uuid().nullable().optional(),
});

export const assignReviewerSchema = z.object({
  technicalReviewerId: z.string().uuid('Reviewer ID must be a valid membership UUID'),
});

export const transitionEnquiryStatusSchema = z.object({
  status: enquiryStatusSchema,
  rejectionReason: z.string().optional(),
});

export type CreateEnquiryDto = z.infer<typeof createEnquirySchema>;
export type UpdateEnquiryDto = z.infer<typeof updateEnquirySchema>;
export type AssignReviewerDto = z.infer<typeof assignReviewerSchema>;
export type TransitionEnquiryStatusDto = z.infer<typeof transitionEnquiryStatusSchema>;

export interface EnquiryListOptions {
  status?: string;
  priority?: string;
  customerId?: string;
  salesOwnerId?: string;
  technicalReviewerId?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

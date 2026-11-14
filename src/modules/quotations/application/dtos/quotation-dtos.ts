import { z } from 'zod';

export const createQuotationSchema = z.object({
  quotationNumber: z.string().min(3).max(100),
  customerId: z.string().uuid(),
  contactId: z.string().uuid(),
  enquiryId: z.string().uuid().optional().nullable(),
  leadId: z.string().uuid().optional().nullable(),
  currency: z.string().min(3).max(3).default('USD'),
  exchangeRate: z.string().default('1.000000'),
  pricingMode: z.enum(['MARGIN_DRIVEN', 'MARKUP_DRIVEN', 'FIXED_PRICE']).default('MARGIN_DRIVEN'),
  taxTreatment: z.enum(['EXCLUSIVE', 'INCLUSIVE']).default('EXCLUSIVE'),
  targetGrossMarginPercent: z.string().default('25.00'),
  targetMarkupPercent: z.string().default('33.33'),
  validityDays: z.number().int().positive().default(30),
  paymentTerms: z.string().max(255).optional().nullable(),
  deliveryTerms: z.string().max(255).optional().nullable(),
  warrantyTerms: z.string().max(255).optional().nullable(),
});

export type CreateQuotationDto = z.infer<typeof createQuotationSchema>;

export const createQuotationFromEnquirySchema = z.object({
  enquiryId: z.string().uuid(),
  quotationNumber: z.string().min(3).max(100),
  currency: z.string().min(3).max(3).default('USD'),
  exchangeRate: z.string().default('1.000000'),
  pricingMode: z.enum(['MARGIN_DRIVEN', 'MARKUP_DRIVEN', 'FIXED_PRICE']).default('MARGIN_DRIVEN'),
  taxTreatment: z.enum(['EXCLUSIVE', 'INCLUSIVE']).default('EXCLUSIVE'),
  targetGrossMarginPercent: z.string().default('25.00'),
  targetMarkupPercent: z.string().default('33.33'),
  validityDays: z.number().int().positive().default(30),
  paymentTerms: z.string().max(255).optional().nullable(),
  deliveryTerms: z.string().max(255).optional().nullable(),
  warrantyTerms: z.string().max(255).optional().nullable(),
});

export type CreateQuotationFromEnquiryDto = z.infer<typeof createQuotationFromEnquirySchema>;

export const updateQuotationStatusSchema = z.object({
  status: z.enum([
    'DRAFT',
    'UNDER_REVIEW',
    'APPROVED',
    'SENT',
    'REVISED',
    'WON',
    'LOST',
    'CANCELLED',
  ]),
  reason: z.string().optional(),
});

export type UpdateQuotationStatusDto = z.infer<typeof updateQuotationStatusSchema>;

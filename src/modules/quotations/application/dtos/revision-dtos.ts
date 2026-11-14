import { z } from 'zod';

export const branchRevisionSchema = z.object({
  changeReason: z.string().min(10, 'Change reason must be at least 10 characters long'),
  currency: z.string().min(3).max(3).optional(),
  exchangeRate: z.string().optional(),
  pricingMode: z.enum(['MARGIN_DRIVEN', 'MARKUP_DRIVEN', 'FIXED_PRICE']).optional(),
  taxTreatment: z.enum(['EXCLUSIVE', 'INCLUSIVE']).optional(),
  targetGrossMarginPercent: z.string().optional(),
  targetMarkupPercent: z.string().optional(),
  projectDiscountPercent: z.string().optional(),
  projectDiscountAmount: z.string().optional(),
  outboundFreight: z.string().optional(),
  validityDays: z.number().int().positive().optional(),
  paymentTerms: z.string().max(255).optional().nullable(),
  deliveryTerms: z.string().max(255).optional().nullable(),
  warrantyTerms: z.string().max(255).optional().nullable(),
});

export type BranchRevisionDto = z.infer<typeof branchRevisionSchema>;

export const applyApprovalProofSchema = z.object({
  approvalProofDigest: z.string().min(1, 'Digest is required'),
  approvalProof: z.record(z.unknown()),
});

export type ApplyApprovalProofDto = z.infer<typeof applyApprovalProofSchema>;

export const updateVersionParametersSchema = z.object({
  pricingMode: z.enum(['MARGIN_DRIVEN', 'MARKUP_DRIVEN', 'FIXED_PRICE']).optional(),
  taxTreatment: z.enum(['EXCLUSIVE', 'INCLUSIVE']).optional(),
  targetGrossMarginPercent: z.string().optional(),
  targetMarkupPercent: z.string().optional(),
  projectDiscountPercent: z.string().optional(),
  projectDiscountAmount: z.string().optional(),
  outboundFreight: z.string().optional(),
  validityDays: z.number().int().positive().optional(),
  paymentTerms: z.string().max(255).optional().nullable(),
  deliveryTerms: z.string().max(255).optional().nullable(),
  warrantyTerms: z.string().max(255).optional().nullable(),
});

export type UpdateVersionParametersDto = z.infer<typeof updateVersionParametersSchema>;

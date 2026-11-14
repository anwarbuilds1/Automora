import { z } from 'zod';

export const addLineItemSchema = z.object({
  itemGroup: z.string().max(150).default('GENERAL'),
  itemType: z.enum(['PRODUCT', 'SERVICE', 'BUYOUT', 'CUSTOM', 'FABRICATION']),
  parentItemId: z.string().uuid().optional().nullable(),
  assemblyPricingMode: z.enum(['NONE', 'ROLLED_UP', 'FIXED_KIT']).default('NONE'),
  partNumber: z.string().min(1).max(150),
  description: z.string().min(1),
  technicalTag: z.string().max(100).optional().nullable(),
  quantity: z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .default('1.000'),
  unitOfMeasure: z.string().max(20).default('EA'),
  unitCost: z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .default('0.0000'),
  unitSellingPrice: z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .optional(),
  markupPercent: z.string().optional(),
  grossMarginPercent: z.string().optional(),
  lineDiscountPercent: z.string().default('0.00'),
  discountEligibility: z.enum(['ELIGIBLE', 'EXCLUDED']).default('ELIGIBLE'),
  taxCode: z.string().max(50).default('STANDARD'),
  taxRatePercent: z.string().default('0.00'),
  isTaxExempt: z.boolean().default(false),
  taxExemptionReason: z.string().optional().nullable(),
  isOptional: z.boolean().default(false),
  isClientSelected: z.boolean().default(false),
  catalogProductId: z.string().uuid().optional().nullable(),
  catalogServiceId: z.string().uuid().optional().nullable(),
  supplierId: z.string().uuid().optional().nullable(),
  supplierQuotationItemId: z.string().uuid().optional().nullable(),
});

export type AddLineItemDto = z.infer<typeof addLineItemSchema>;

export const updateLineItemSchema = addLineItemSchema.partial();
export type UpdateLineItemDto = z.infer<typeof updateLineItemSchema>;

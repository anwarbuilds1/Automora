import { z } from 'zod';

const DECIMAL_REGEX = /^\d+(\.\d{1,4})?$/;
const PERCENT_REGEX = /^\d+(\.\d{1,2})?$/;

export const supplierQuotationItemSchema = z.object({
  catalogProductId: z.string().uuid().optional().nullable(),
  partNumber: z.string().min(1, 'Part number is required').max(150),
  description: z.string().min(1, 'Description is required').max(1000),
  quantity: z
    .string()
    .regex(/^\d+(\.\d{1,3})?$/, 'Quantity must be decimal up to 3 places')
    .refine((v) => parseFloat(v) > 0, 'Quantity must be greater than 0')
    .default('1.000'),
  unitCost: z
    .string()
    .regex(DECIMAL_REGEX, 'Unit cost must be valid decimal (up to 4 places)')
    .refine((v) => parseFloat(v) >= 0, 'Unit cost must be non-negative'),
  discountPercent: z
    .string()
    .regex(PERCENT_REGEX, 'Discount % must be decimal (up to 2 places)')
    .refine((v) => {
      const n = parseFloat(v);
      return n >= 0 && n <= 100;
    }, 'Discount percentage must be between 0 and 100')
    .default('0.00'),
  netUnitCost: z.string().regex(DECIMAL_REGEX).optional(),
  leadTimeDays: z.number().int().min(0).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export type SupplierQuotationItemDto = z.infer<typeof supplierQuotationItemSchema>;

export const createSupplierQuotationSchema = z.object({
  supplierId: z.string().uuid('Invalid supplier ID'),
  quotationReferenceNumber: z.string().min(1, 'Quotation reference required').max(150),
  enquiryReference: z.string().max(150).optional().nullable(),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid until must be YYYY-MM-DD'),
  currency: z.string().length(3).default('USD'),
  paymentTerms: z.string().max(100).optional().nullable(),
  storageReference: z.string().optional().nullable(),
  notes: z.string().max(3000).optional().nullable(),
  items: z.array(supplierQuotationItemSchema).min(1, 'At least one line item is required'),
});

export type CreateSupplierQuotationDto = z.infer<typeof createSupplierQuotationSchema>;

export const reviseSupplierQuotationSchema = z.object({
  validUntil: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid until must be YYYY-MM-DD')
    .optional(),
  paymentTerms: z.string().max(100).optional().nullable(),
  notes: z.string().max(3000).optional().nullable(),
  storageReference: z.string().optional().nullable(),
  items: z.array(supplierQuotationItemSchema).min(1).optional(),
});

export type ReviseSupplierQuotationDto = z.infer<typeof reviseSupplierQuotationSchema>;

export const mapSupplierProductSchema = z.object({
  catalogProductId: z.string().uuid('Invalid catalog product ID'),
  supplierPartNumber: z.string().max(150).optional().nullable(),
  standardDiscountPercent: z
    .string()
    .regex(PERCENT_REGEX, 'Discount % must be decimal (up to 2 places)')
    .refine((v) => {
      const n = parseFloat(v);
      return n >= 0 && n <= 100;
    }, 'Discount percentage must be between 0 and 100')
    .default('0.00'),
  standardLeadTimeDays: z.number().int().min(0).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export type MapSupplierProductDto = z.infer<typeof mapSupplierProductSchema>;

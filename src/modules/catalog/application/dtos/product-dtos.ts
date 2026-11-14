import { z } from 'zod';

const DECIMAL_REGEX = /^\d+(\.\d{1,4})?$/;

export const createProductSchema = z.object({
  categoryId: z.string().uuid().optional().nullable(),
  sku: z
    .string()
    .min(2, 'SKU must be at least 2 characters')
    .max(100)
    .regex(/^[A-Za-z0-9_.-]+$/, 'SKU contains invalid characters'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(255),
  category: z.string().min(2).max(100).default('GENERAL'),
  manufacturer: z.string().min(2, 'Manufacturer required').max(150),
  modelSeries: z.string().max(150).optional().nullable(),
  partNumber: z.string().min(1, 'Part number required').max(150),
  technicalDescription: z.string().max(5000).optional().nullable(),
  unitOfMeasure: z.string().min(1).max(20).default('EA'),
  standardListPrice: z
    .string()
    .regex(DECIMAL_REGEX, 'Standard list price must be a valid positive decimal (up to 4 places)')
    .default('0.0000'),
  currency: z.string().length(3).default('USD'),
  specifications: z.record(z.unknown()).default({}),
  isActive: z.boolean().default(true),
});

export type CreateProductDto = z.infer<typeof createProductSchema>;

export const updateProductSchema = z.object({
  categoryId: z.string().uuid().optional().nullable(),
  name: z.string().min(2).max(255).optional(),
  category: z.string().min(2).max(100).optional(),
  manufacturer: z.string().min(2).max(150).optional(),
  modelSeries: z.string().max(150).optional().nullable(),
  partNumber: z.string().min(1).max(150).optional(),
  technicalDescription: z.string().max(5000).optional().nullable(),
  unitOfMeasure: z.string().min(1).max(20).optional(),
  specifications: z.record(z.unknown()).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateProductDto = z.infer<typeof updateProductSchema>;

export const updateProductPriceSchema = z.object({
  newPrice: z.string().regex(DECIMAL_REGEX, 'New price must be a valid decimal (up to 4 places)'),
  changeReason: z.string().min(3, 'Reason must be at least 3 characters').max(500),
  effectiveDate: z.string().datetime().optional(),
});

export type UpdateProductPriceDto = z.infer<typeof updateProductPriceSchema>;

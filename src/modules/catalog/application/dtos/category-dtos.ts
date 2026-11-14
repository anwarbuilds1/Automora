import { z } from 'zod';

export const createCategorySchema = z.object({
  code: z
    .string()
    .min(2, 'Category code must be at least 2 characters')
    .max(50)
    .regex(/^[A-Z0-9_-]+$/, 'Code must be uppercase alphanumeric, hyphens or underscores'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(150),
  description: z.string().max(1000).optional().nullable(),
  parentCategoryId: z.string().uuid('Invalid parent category ID').optional().nullable(),
  isActive: z.boolean().default(true),
});

export type CreateCategoryDto = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z.object({
  name: z.string().min(2).max(150).optional(),
  description: z.string().max(1000).optional().nullable(),
  parentCategoryId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional(),
});

export type UpdateCategoryDto = z.infer<typeof updateCategorySchema>;

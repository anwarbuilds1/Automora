import { z } from 'zod';

export const supplierTypeEnum = z.enum([
  'OEM_MANUFACTURER',
  'AUTHORIZED_DISTRIBUTOR',
  'PANEL_SHOP',
  'FABRICATOR',
  'LOGISTICS_PROVIDER',
]);

export const supplierStatusEnum = z.enum(['ACTIVE', 'INACTIVE', 'BLOCKED']);

export const createSupplierSchema = z.object({
  name: z.string().min(2, 'Supplier name required').max(255),
  code: z
    .string()
    .min(2, 'Code must be at least 2 characters')
    .max(100)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code must be alphanumeric, hyphens or underscores'),
  supplierType: supplierTypeEnum.default('AUTHORIZED_DISTRIBUTOR'),
  taxId: z.string().max(100).optional().nullable(),
  currency: z.string().length(3).default('USD'),
  paymentTerms: z.string().max(100).default('NET_30'),
  status: supplierStatusEnum.default('ACTIVE'),
  rating: z
    .string()
    .regex(/^\d(\.\d{1,2})?$/)
    .optional()
    .nullable(),
  notes: z.string().max(3000).optional().nullable(),
});

export type CreateSupplierDto = z.infer<typeof createSupplierSchema>;

export const updateSupplierSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  supplierType: supplierTypeEnum.optional(),
  taxId: z.string().max(100).optional().nullable(),
  currency: z.string().length(3).optional(),
  paymentTerms: z.string().max(100).optional(),
  status: supplierStatusEnum.optional(),
  rating: z
    .string()
    .regex(/^\d(\.\d{1,2})?$/)
    .optional()
    .nullable(),
  notes: z.string().max(3000).optional().nullable(),
});

export type UpdateSupplierDto = z.infer<typeof updateSupplierSchema>;

export const createSupplierContactSchema = z.object({
  name: z.string().min(2, 'Contact name required').max(150),
  designation: z.string().max(100).optional().nullable(),
  department: z.string().max(100).optional().nullable(),
  email: z.string().email('Invalid email').optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  isPrimary: z.boolean().default(false),
});

export type CreateSupplierContactDto = z.infer<typeof createSupplierContactSchema>;

export const updateSupplierContactSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  designation: z.string().max(100).optional().nullable(),
  department: z.string().max(100).optional().nullable(),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  isPrimary: z.boolean().optional(),
});

export type UpdateSupplierContactDto = z.infer<typeof updateSupplierContactSchema>;

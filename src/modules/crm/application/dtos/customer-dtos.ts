import { z } from 'zod';

export const addressSchema = z.object({
  street: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
});

export const customerTypeSchema = z.enum([
  'PROSPECT',
  'END_USER',
  'OEM',
  'SYSTEM_INTEGRATOR',
  'DISTRIBUTOR',
]);

export const customerStatusSchema = z.enum(['ACTIVE', 'INACTIVE', 'BLOCKED', 'ARCHIVED']);

export const createCustomerSchema = z.object({
  name: z.string().min(1, 'Customer name is required').max(255),
  code: z.string().max(50).optional(),
  customerType: customerTypeSchema.default('PROSPECT'),
  industry: z.string().max(100).optional(),
  gstin: z.string().max(50).optional(),
  pan: z.string().max(50).optional(),
  billingAddress: addressSchema.default({}),
  shippingAddress: addressSchema.default({}),
  status: customerStatusSchema.default('ACTIVE'),
  notes: z.string().optional(),
});

export const updateCustomerSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  code: z.string().max(50).optional(),
  customerType: customerTypeSchema.optional(),
  industry: z.string().max(100).optional(),
  gstin: z.string().max(50).optional(),
  pan: z.string().max(50).optional(),
  billingAddress: addressSchema.optional(),
  shippingAddress: addressSchema.optional(),
  status: customerStatusSchema.optional(),
  notes: z.string().optional(),
});

export const createContactSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  designation: z.string().max(100).optional(),
  department: z.string().max(100).optional(),
  email: z.string().email('Invalid email address').max(255).optional(),
  phone: z.string().max(50).optional(),
  mobile: z.string().max(50).optional(),
  isPrimary: z.boolean().default(false),
  notes: z.string().optional(),
});

export const updateContactSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  designation: z.string().max(100).optional(),
  department: z.string().max(100).optional(),
  email: z.string().email('Invalid email address').max(255).optional(),
  phone: z.string().max(50).optional(),
  mobile: z.string().max(50).optional(),
  isPrimary: z.boolean().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  notes: z.string().optional(),
});

export type CreateCustomerDto = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerDto = z.infer<typeof updateCustomerSchema>;
export type CreateContactDto = z.infer<typeof createContactSchema>;
export type UpdateContactDto = z.infer<typeof updateContactSchema>;

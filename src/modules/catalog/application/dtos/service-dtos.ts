import { z } from 'zod';

const DECIMAL_REGEX = /^\d+(\.\d{1,4})?$/;

export const serviceTypeEnum = z.enum([
  'ENGINEERING',
  'DESIGN',
  'FABRICATION',
  'TESTING_FAT_SAT',
  'INSTALLATION',
  'COMMISSIONING',
  'TRAINING',
  'MAINTENANCE_AMC',
]);

export const createServiceSchema = z.object({
  serviceCode: z
    .string()
    .min(2, 'Service code must be at least 2 characters')
    .max(100)
    .regex(/^[A-Za-z0-9_.-]+$/, 'Service code contains invalid characters'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(255),
  serviceType: serviceTypeEnum,
  description: z.string().max(3000).optional().nullable(),
  unitOfMeasure: z.string().min(1).max(20).default('HOUR'),
  standardHourlyRate: z
    .string()
    .regex(DECIMAL_REGEX, 'Standard rate must be a valid positive decimal (up to 4 places)')
    .default('0.0000'),
  currency: z.string().length(3).default('USD'),
  isActive: z.boolean().default(true),
});

export type CreateServiceDto = z.infer<typeof createServiceSchema>;

export const updateServiceSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  serviceType: serviceTypeEnum.optional(),
  description: z.string().max(3000).optional().nullable(),
  unitOfMeasure: z.string().min(1).max(20).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateServiceDto = z.infer<typeof updateServiceSchema>;

export const updateServiceRateSchema = z.object({
  newRate: z.string().regex(DECIMAL_REGEX, 'New rate must be a valid decimal (up to 4 places)'),
  changeReason: z.string().min(3, 'Reason must be at least 3 characters').max(500),
  effectiveDate: z.string().datetime().optional(),
});

export type UpdateServiceRateDto = z.infer<typeof updateServiceRateSchema>;

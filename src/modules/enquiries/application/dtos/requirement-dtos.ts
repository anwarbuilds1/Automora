import { z } from 'zod';

export const requirementStatusSchema = z.enum([
  'SPECIFIED',
  'FEASIBLE',
  'NOT_FEASIBLE',
  'NEEDS_CLARIFICATION',
  'DEVIATION_ACCEPTED',
]);

export const requirementDataTypeSchema = z.enum(['STRING', 'NUMBER', 'BOOLEAN', 'RANGE', 'ENUM']);

export const createRequirementSchema = z.object({
  title: z.string().min(1, 'Requirement title is required').max(255),
  description: z.string().optional(),
  technicalParameter: z.string().min(1, 'Technical parameter is required').max(150),
  requiredValue: z.string().min(1, 'Required value is required'),
  unit: z.string().max(50).optional(),
  dataType: requirementDataTypeSchema.default('STRING'),
  isMandatory: z.boolean().default(true),
  sourceReference: z.string().max(150).optional(),
  remarks: z.string().optional(),
  status: requirementStatusSchema.default('SPECIFIED'),
});

export const updateRequirementSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
  technicalParameter: z.string().min(1).max(150).optional(),
  requiredValue: z.string().min(1).optional(),
  unit: z.string().max(50).nullable().optional(),
  dataType: requirementDataTypeSchema.optional(),
  isMandatory: z.boolean().optional(),
  sourceReference: z.string().max(150).nullable().optional(),
  remarks: z.string().nullable().optional(),
  status: requirementStatusSchema.optional(),
});

export type CreateRequirementDto = z.infer<typeof createRequirementSchema>;
export type UpdateRequirementDto = z.infer<typeof updateRequirementSchema>;

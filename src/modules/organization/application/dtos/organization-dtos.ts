import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().min(2, 'Organization name must be at least 2 characters').max(255),
  slug: z
    .string()
    .min(3, 'Slug must be at least 3 characters')
    .max(100, 'Slug cannot exceed 100 characters')
    .regex(
      /^[a-z0-9][a-z0-9-]{1,98}[a-z0-9]$/,
      'Slug must consist of lowercase alphanumeric characters and hyphens',
    ),
  currency: z.string().length(3, 'Currency must be a 3-letter ISO code').default('USD'),
  settings: z.record(z.unknown()).optional().default({}),
});

export type CreateOrganizationDto = z.infer<typeof createOrganizationSchema>;

export const addMemberSchema = z.object({
  userId: z.string().uuid('Invalid user UUID format'),
  roles: z.array(z.string()).default(['SALES_ENGINEER']),
});

export type AddMemberDto = z.infer<typeof addMemberSchema>;

export const assignRoleSchema = z.object({
  membershipId: z.string().uuid('Invalid membership UUID format'),
  roleCode: z.string().min(1, 'Role code is required'),
});

export type AssignRoleDto = z.infer<typeof assignRoleSchema>;

export type OrganizationStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  currency: string;
  status: OrganizationStatus;
  settings: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOrganizationInput {
  name: string;
  slug: string;
  currency?: string;
  settings?: Record<string, unknown>;
}

export function validateOrganizationSlug(slug: string): boolean {
  // Lowercase alphanumeric and hyphens, 3 to 100 characters
  return /^[a-z0-9][a-z0-9-]{1,98}[a-z0-9]$/.test(slug);
}

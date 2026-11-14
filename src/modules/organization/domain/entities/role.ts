export type SystemRoleCode =
  | 'ORG_ADMIN'
  | 'MANAGING_DIRECTOR'
  | 'SALES_MANAGER'
  | 'SALES_ENGINEER'
  | 'ESTIMATION_ENGINEER'
  | 'PROJECT_MANAGER'
  | 'FINANCE_CONTROLLER'
  | 'READ_ONLY_AUDITOR';

export interface Permission {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: string;
  createdAt: Date;
}

export interface Role {
  id: string;
  organizationId: string | null;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoleWithPermissions extends Role {
  permissions: Permission[];
}

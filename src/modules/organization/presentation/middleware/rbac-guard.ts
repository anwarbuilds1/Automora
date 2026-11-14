import { ForbiddenError } from '../../../../shared/errors/forbidden-error';
import { UnauthorizedError } from '../../../../shared/errors/unauthorized-error';
import { TenantRequest } from './tenant-context-middleware';

export class RbacGuard {
  public static assertPermission(req: TenantRequest, requiredPermission: string): void {
    if (!req.tenant) {
      throw new UnauthorizedError('Tenant context required for RBAC authorization check.');
    }

    // Tenant ORG_ADMIN possesses comprehensive operational authority
    if (req.tenant.roles.includes('ORG_ADMIN')) {
      return;
    }

    if (!req.tenant.permissions.includes(requiredPermission)) {
      throw new ForbiddenError(
        `Insufficient privileges. Missing required permission: '${requiredPermission}'.`,
      );
    }
  }

  public static assertRole(req: TenantRequest, requiredRole: string): void {
    if (!req.tenant) {
      throw new UnauthorizedError('Tenant context required for RBAC authorization check.');
    }

    if (req.tenant.roles.includes('ORG_ADMIN') || req.tenant.roles.includes(requiredRole)) {
      return;
    }

    throw new ForbiddenError(
      `Insufficient privileges. Missing required role assignment: '${requiredRole}'.`,
    );
  }
}

import { Pool } from 'pg';
import { GenericRequest } from './auth-guard';
import { PostgresMembershipRepository } from '../../infrastructure/repositories/postgres-membership-repository';
import { UnauthorizedError } from '../../../../shared/errors/unauthorized-error';
import { ForbiddenError } from '../../../../shared/errors/forbidden-error';
import { ValidationError } from '../../../../shared/errors/validation-error';
import { runInTenantTransaction } from '../../../../shared/infrastructure/database/tenant-transaction';
import { getDatabasePool } from '../../../../shared/infrastructure/database/connection-pool';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface TenantContext {
  id: string;
  roles: string[];
  permissions: string[];
}

export interface TenantRequest extends GenericRequest {
  tenant?: TenantContext;
}

export class TenantContextMiddleware {
  private readonly memberRepo: PostgresMembershipRepository;
  private readonly pool: Pool;

  constructor(memberRepo: PostgresMembershipRepository, pool?: Pool) {
    this.memberRepo = memberRepo;
    this.pool = pool ?? getDatabasePool();
  }

  public extractTenantId(req: GenericRequest): string {
    const rawHeader = req.headers['x-organization-id'] ?? req.headers['X-Organization-Id'];
    if (!rawHeader) {
      throw new ValidationError("Missing required 'x-organization-id' tenant context header.");
    }

    const tenantId = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    if (!UUID_REGEX.test(tenantId.trim())) {
      throw new ValidationError(
        `Invalid organization identifier format: '${tenantId}'. Must be a valid UUID.`,
      );
    }

    return tenantId.trim();
  }

  public async resolveTenantContext(req: TenantRequest): Promise<TenantContext> {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required prior to resolving tenant context.');
    }

    const tenantId = this.extractTenantId(req);

    // Verify active membership and fetch permissions within tenant transaction
    const context = await runInTenantTransaction(
      tenantId,
      async (client) => {
        // Assert user account is active globally
        const userCheck = await client.query('SELECT is_active FROM users WHERE id = $1', [
          req.user!.id,
        ]);
        if (userCheck.rows.length === 0 || !userCheck.rows[0].is_active) {
          throw new ForbiddenError('Access denied. User account is deactivated or does not exist.');
        }

        // Assert organization is active
        const orgCheck = await client.query('SELECT status FROM organizations WHERE id = $1', [
          tenantId,
        ]);
        if (orgCheck.rows.length === 0 || orgCheck.rows[0].status !== 'ACTIVE') {
          throw new ForbiddenError(`Access denied. Organization is not in ACTIVE status.`);
        }

        const membership = await this.memberRepo.findMembership(client, tenantId, req.user!.id);
        if (!membership) {
          throw new ForbiddenError(
            'Access denied. User does not have membership in this organization.',
          );
        }

        if (membership.status !== 'ACTIVE') {
          throw new ForbiddenError(
            `Access denied. Organization membership status is '${membership.status}'.`,
          );
        }

        const { roles, permissions } = await this.memberRepo.getRolesAndPermissions(
          client,
          tenantId,
          req.user!.id,
        );

        return {
          id: tenantId,
          roles,
          permissions,
        };
      },
      { pool: this.pool },
    );

    req.tenant = context;
    return context;
  }
}

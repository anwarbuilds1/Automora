import { Pool } from 'pg';
import { Organization } from '../../domain/entities/organization';
import { MemberDetail, OrganizationMembership } from '../../domain/entities/membership';
import { PostgresOrganizationRepository } from '../../infrastructure/repositories/postgres-organization-repository';
import { PostgresMembershipRepository } from '../../infrastructure/repositories/postgres-membership-repository';
import { PostgresUserRepository } from '../../infrastructure/repositories/postgres-user-repository';
import {
  AddMemberDto,
  AssignRoleDto,
  CreateOrganizationDto,
  addMemberSchema,
  assignRoleSchema,
  createOrganizationSchema,
} from '../dtos/organization-dtos';
import { NotFoundError } from '../../../../shared/errors/not-found-error';
import { ConflictError } from '../../../../shared/errors/conflict-error';
import {
  runInTenantTransaction,
  runWithoutTenantContext,
} from '../../../../shared/infrastructure/database/tenant-transaction';
import { getDatabasePool } from '../../../../shared/infrastructure/database/connection-pool';

export class OrganizationService {
  private readonly orgRepo: PostgresOrganizationRepository;
  private readonly memberRepo: PostgresMembershipRepository;
  private readonly userRepo: PostgresUserRepository;
  private readonly pool: Pool;

  constructor(
    orgRepo: PostgresOrganizationRepository,
    memberRepo: PostgresMembershipRepository,
    userRepo: PostgresUserRepository,
    pool?: Pool,
  ) {
    this.orgRepo = orgRepo;
    this.memberRepo = memberRepo;
    this.userRepo = userRepo;
    this.pool = pool ?? getDatabasePool();
  }

  public async createOrganization(
    userId: string,
    rawInput: CreateOrganizationDto,
  ): Promise<{ organization: Organization; membership: OrganizationMembership }> {
    const input = createOrganizationSchema.parse(rawInput);

    return runWithoutTenantContext(
      async (client) => {
        const user = await this.userRepo.findById(client, userId);
        if (!user) {
          throw new NotFoundError('User', userId);
        }

        const existingSlug = await this.orgRepo.findBySlug(client, input.slug);
        if (existingSlug) {
          throw new ConflictError(`Organization with slug '${input.slug}' already exists.`);
        }

        let organization: Organization;
        try {
          organization = await this.orgRepo.create(client, input);
        } catch (err: unknown) {
          if ((err as { code?: string })?.code === '23505') {
            throw new ConflictError(`Organization with slug '${input.slug}' already exists.`);
          }
          throw err;
        }

        // Set tenant context to allow inserting membership and roles
        await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [
          organization.id,
        ]);

        const membership = await this.memberRepo.createMembership(
          client,
          organization.id,
          userId,
          'ACTIVE',
        );

        const adminRole = await this.memberRepo.findRoleByCode(client, 'ORG_ADMIN');
        if (adminRole) {
          await this.memberRepo.assignRole(client, organization.id, membership.id, adminRole.id);
        }

        return { organization, membership };
      },
      { pool: this.pool },
    );
  }

  public async getOrganization(tenantId: string): Promise<Organization> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const org = await this.orgRepo.findById(client, tenantId);
        if (!org) {
          throw new NotFoundError('Organization', tenantId);
        }
        return org;
      },
      { pool: this.pool },
    );
  }

  public async listMembers(tenantId: string): Promise<MemberDetail[]> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.memberRepo.listMembers(client, tenantId);
      },
      { pool: this.pool },
    );
  }

  public async addMember(
    tenantId: string,
    rawInput: AddMemberDto,
  ): Promise<OrganizationMembership> {
    const input = addMemberSchema.parse(rawInput);

    return runInTenantTransaction(
      tenantId,
      async (client) => {
        const user = await this.userRepo.findById(client, input.userId);
        if (!user) {
          throw new NotFoundError('User', input.userId);
        }

        const existingMembership = await this.memberRepo.findMembership(
          client,
          tenantId,
          input.userId,
        );
        if (existingMembership) {
          throw new ConflictError('User is already a member of this organization.');
        }

        const membership = await this.memberRepo.createMembership(
          client,
          tenantId,
          input.userId,
          'ACTIVE',
        );

        for (const roleCode of input.roles) {
          const role = await this.memberRepo.findRoleByCode(client, roleCode, tenantId);
          if (role) {
            await this.memberRepo.assignRole(client, tenantId, membership.id, role.id);
          }
        }

        return membership;
      },
      { pool: this.pool },
    );
  }

  public async assignRole(tenantId: string, rawInput: AssignRoleDto): Promise<void> {
    const input = assignRoleSchema.parse(rawInput);

    await runInTenantTransaction(
      tenantId,
      async (client) => {
        const role = await this.memberRepo.findRoleByCode(client, input.roleCode, tenantId);
        if (!role) {
          throw new NotFoundError('Role', input.roleCode);
        }

        await this.memberRepo.assignRole(client, tenantId, input.membershipId, role.id);
      },
      { pool: this.pool },
    );
  }

  public async getUserTenantContext(
    tenantId: string,
    userId: string,
  ): Promise<{ roles: string[]; permissions: string[] }> {
    return runInTenantTransaction(
      tenantId,
      async (client) => {
        return this.memberRepo.getRolesAndPermissions(client, tenantId, userId);
      },
      { pool: this.pool },
    );
  }
}

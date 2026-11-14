import { PoolClient, QueryResult } from 'pg';
import { MemberDetail, OrganizationMembership } from '../../domain/entities/membership';
import { Role } from '../../domain/entities/role';

interface MembershipRow {
  id: string;
  organization_id: string;
  user_id: string;
  status: OrganizationMembership['status'];
  created_at: Date;
  updated_at: Date;
}

interface MemberDetailRow {
  membership_id: string;
  organization_id: string;
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  status: OrganizationMembership['status'];
  joined_at: Date;
  roles: string[] | null;
}

interface RoleRow {
  id: string;
  organization_id: string | null;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
  created_at: Date;
  updated_at: Date;
}

export class PostgresMembershipRepository {
  private mapMembership(row: MembershipRow): OrganizationMembership {
    return {
      id: row.id,
      organizationId: row.organization_id,
      userId: row.user_id,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapRole(row: RoleRow): Role {
    return {
      id: row.id,
      organizationId: row.organization_id,
      code: row.code,
      name: row.name,
      description: row.description,
      isSystem: row.is_system,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public async createMembership(
    client: PoolClient,
    orgId: string,
    userId: string,
    status: OrganizationMembership['status'] = 'ACTIVE',
  ): Promise<OrganizationMembership> {
    const query = `
      INSERT INTO organization_memberships (organization_id, user_id, status)
      VALUES ($1, $2, $3)
      RETURNING *;
    `;
    const result: QueryResult<MembershipRow> = await client.query(query, [orgId, userId, status]);
    return this.mapMembership(result.rows[0]);
  }

  public async findMembership(
    client: PoolClient,
    orgId: string,
    userId: string,
  ): Promise<OrganizationMembership | null> {
    const query = `
      SELECT * FROM organization_memberships
      WHERE organization_id = $1 AND user_id = $2;
    `;
    const result: QueryResult<MembershipRow> = await client.query(query, [orgId, userId]);
    if (result.rows.length === 0) {
      return null;
    }
    return this.mapMembership(result.rows[0]);
  }

  public async listMembers(client: PoolClient, orgId: string): Promise<MemberDetail[]> {
    const query = `
      SELECT 
        m.id AS membership_id,
        m.organization_id,
        m.user_id,
        u.email,
        u.first_name,
        u.last_name,
        m.status,
        m.created_at AS joined_at,
        COALESCE(
          array_agg(r.code) FILTER (WHERE r.code IS NOT NULL),
          ARRAY[]::text[]
        ) AS roles
      FROM organization_memberships m
      JOIN users u ON m.user_id = u.id
      LEFT JOIN membership_roles mr ON mr.membership_id = m.id AND mr.organization_id = m.organization_id
      LEFT JOIN roles r ON mr.role_id = r.id
      WHERE m.organization_id = $1
      GROUP BY m.id, m.organization_id, m.user_id, u.email, u.first_name, u.last_name, m.status, m.created_at;
    `;
    const result: QueryResult<MemberDetailRow> = await client.query(query, [orgId]);
    return result.rows.map((row) => ({
      membershipId: row.membership_id,
      organizationId: row.organization_id,
      userId: row.user_id,
      email: row.email,
      firstName: row.first_name,
      lastName: row.last_name,
      status: row.status,
      roles: row.roles ?? [],
      joinedAt: row.joined_at,
    }));
  }

  public async assignRole(
    client: PoolClient,
    orgId: string,
    membershipId: string,
    roleId: string,
  ): Promise<void> {
    const query = `
      INSERT INTO membership_roles (organization_id, membership_id, role_id)
      VALUES ($1, $2, $3)
      ON CONFLICT (membership_id, role_id) DO NOTHING;
    `;
    await client.query(query, [orgId, membershipId, roleId]);
  }

  public async removeRole(
    client: PoolClient,
    orgId: string,
    membershipId: string,
    roleId: string,
  ): Promise<void> {
    const query = `
      DELETE FROM membership_roles
      WHERE organization_id = $1 AND membership_id = $2 AND role_id = $3;
    `;
    await client.query(query, [orgId, membershipId, roleId]);
  }

  public async findRoleByCode(
    client: PoolClient,
    code: string,
    orgId?: string,
  ): Promise<Role | null> {
    const query = `
      SELECT * FROM roles
      WHERE code = $1 AND (organization_id IS NULL OR organization_id = $2)
      ORDER BY organization_id NULLS LAST
      LIMIT 1;
    `;
    const result: QueryResult<RoleRow> = await client.query(query, [code, orgId ?? null]);
    if (result.rows.length === 0) {
      return null;
    }
    return this.mapRole(result.rows[0]);
  }

  public async createCustomRole(
    client: PoolClient,
    orgId: string,
    code: string,
    name: string,
    description?: string,
  ): Promise<Role> {
    const query = `
      INSERT INTO roles (organization_id, code, name, description, is_system)
      VALUES ($1, $2, $3, $4, false)
      RETURNING *;
    `;
    const result: QueryResult<RoleRow> = await client.query(query, [
      orgId,
      code,
      name,
      description ?? null,
    ]);
    return this.mapRole(result.rows[0]);
  }

  public async getRolesAndPermissions(
    client: PoolClient,
    orgId: string,
    userId: string,
  ): Promise<{ roles: string[]; permissions: string[] }> {
    const query = `
      SELECT 
        COALESCE(array_agg(DISTINCT r.code) FILTER (WHERE r.code IS NOT NULL), ARRAY[]::text[]) AS roles,
        COALESCE(array_agg(DISTINCT p.code) FILTER (WHERE p.code IS NOT NULL), ARRAY[]::text[]) AS permissions
      FROM organization_memberships m
      JOIN membership_roles mr ON mr.membership_id = m.id AND mr.organization_id = m.organization_id
      JOIN roles r ON mr.role_id = r.id
      LEFT JOIN role_permissions rp ON rp.role_id = r.id
      LEFT JOIN permissions p ON rp.permission_id = p.id
      WHERE m.organization_id = $1 AND m.user_id = $2 AND m.status = 'ACTIVE';
    `;
    const result = await client.query(query, [orgId, userId]);
    if (result.rows.length === 0) {
      return { roles: [], permissions: [] };
    }
    return {
      roles: result.rows[0].roles || [],
      permissions: result.rows[0].permissions || [],
    };
  }
}

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { getTestPool } from './test-helpers';
import { BcryptPasswordHasher } from '../infrastructure/auth/bcrypt-password-hasher';
import { JwtTokenService } from '../infrastructure/auth/jwt-token-service';
import { AuthService } from '../application/services/auth-service';
import { OrganizationService } from '../application/services/organization-service';
import { PostgresUserRepository } from '../infrastructure/repositories/postgres-user-repository';
import { PostgresOrganizationRepository } from '../infrastructure/repositories/postgres-organization-repository';
import { PostgresMembershipRepository } from '../infrastructure/repositories/postgres-membership-repository';
import { RbacGuard } from '../presentation/middleware/rbac-guard';
import { UnauthorizedError } from '../../../shared/errors/unauthorized-error';
import { ForbiddenError } from '../../../shared/errors/forbidden-error';
import { ConflictError } from '../../../shared/errors/conflict-error';
import { ValidationError } from '../../../shared/errors/validation-error';
import { closeDatabasePool } from '../../../shared/infrastructure/database/connection-pool';

describe('Phase 1 Authentication & RBAC Foundation', () => {
  let pool: Pool;
  let authService: AuthService;
  let orgService: OrganizationService;
  let memberRepo: PostgresMembershipRepository;

  beforeAll(() => {
    pool = getTestPool();
    const hasher = new BcryptPasswordHasher(4);
    const tokenService = new JwtTokenService({ secret: 'test-secret-suite-key' });
    const userRepo = new PostgresUserRepository();
    const orgRepo = new PostgresOrganizationRepository();
    memberRepo = new PostgresMembershipRepository();

    authService = new AuthService(userRepo, hasher, tokenService, pool);
    orgService = new OrganizationService(orgRepo, memberRepo, userRepo, pool);
  });

  afterAll(async () => {
    await closeDatabasePool();
  });

  describe('Password Hashing Foundation', () => {
    const hasher = new BcryptPasswordHasher(4);

    it('generates unique salts for identical passwords', async () => {
      const pwd = 'EnterprisePassword#2026';
      const hash1 = await hasher.hash(pwd);
      const hash2 = await hasher.hash(pwd);
      expect(hash1).not.toBe(hash2);
      expect(await hasher.compare(pwd, hash1)).toBe(true);
      expect(await hasher.compare(pwd, hash2)).toBe(true);
    });

    it('rejects passwords shorter than 8 characters', async () => {
      await expect(hasher.hash('short')).rejects.toThrow(ValidationError);
    });

    it('fails verification for incorrect passwords', async () => {
      const hash = await hasher.hash('CorrectPassword123');
      expect(await hasher.compare('WrongPassword', hash)).toBe(false);
    });
  });

  describe('JWT Session & Token Lifecycle', () => {
    const tokenService = new JwtTokenService({ secret: 'secret-key-for-test' });

    it('issues and verifies valid JWT tokens', () => {
      const payload = { sub: '00000000-0000-0000-0000-000000000001', email: 'engineer@aztec.com' };
      const token = tokenService.generateToken(payload, '1h');
      const decoded = tokenService.verifyToken(token);
      expect(decoded.sub).toBe(payload.sub);
      expect(decoded.email).toBe(payload.email);
    });

    it('rejects expired tokens with UnauthorizedError', async () => {
      const payload = { sub: '00000000-0000-0000-0000-000000000001', email: 'test@aztec.com' };
      const expiredToken = tokenService.generateToken(payload, -10); // Expired 10s ago
      expect(() => tokenService.verifyToken(expiredToken)).toThrow(UnauthorizedError);
    });

    it('rejects forged tokens with invalid signatures', () => {
      const otherTokenService = new JwtTokenService({ secret: 'malicious-attacker-secret' });
      const forgedToken = otherTokenService.generateToken({
        sub: 'admin-id',
        email: 'admin@aztec.com',
      });
      expect(() => tokenService.verifyToken(forgedToken)).toThrow(UnauthorizedError);
    });
  });

  describe('AuthService Registration & Login', () => {
    const random = Math.floor(Math.random() * 1000000);
    const email = `engineer_${random}@aztec-automation.com`;

    it('registers user, hashes password, and issues initial token', async () => {
      const res = await authService.register({
        email,
        password: 'SecurePassword123!',
        firstName: 'Farhan',
        lastName: 'Ahmed',
      });

      expect(res.user.email).toBe(email);
      expect(res.user.firstName).toBe('Farhan');
      expect(res.token).toBeDefined();
    });

    it('prevents duplicate email registration', async () => {
      await expect(
        authService.register({
          email,
          password: 'AnotherPassword123!',
          firstName: 'Farhan',
          lastName: 'Ahmed',
        }),
      ).rejects.toThrow(ConflictError);
    });

    it('authenticates user with valid credentials', async () => {
      const res = await authService.login({
        email,
        password: 'SecurePassword123!',
      });
      expect(res.user.email).toBe(email);
      expect(res.token).toBeDefined();
    });

    it('rejects login with invalid password', async () => {
      await expect(authService.login({ email, password: 'WrongPassword999!' })).rejects.toThrow(
        UnauthorizedError,
      );
    });
  });

  describe('RBAC & Role Provisioning', () => {
    it('provisions creator with ORG_ADMIN role on organization creation', async () => {
      const random = Math.floor(Math.random() * 1000000);
      const userRes = await authService.register({
        email: `founder_${random}@aztec.com`,
        password: 'StrongPassword123!',
        firstName: 'Anwar',
        lastName: 'Founder',
      });

      const { organization, membership } = await orgService.createOrganization(userRes.user.id, {
        name: `AZtec Systems ${random}`,
        slug: `aztec-sys-${random}`,
        currency: 'USD',
      });

      expect(organization.id).toBeDefined();
      expect(membership.status).toBe('ACTIVE');

      const userContext = await orgService.getUserTenantContext(organization.id, userRes.user.id);
      expect(userContext.roles).toContain('ORG_ADMIN');
    });

    it('enforces RBAC permissions through RbacGuard', () => {
      const adminReq = {
        headers: {},
        tenant: {
          id: '00000000-0000-0000-0000-000000000001',
          roles: ['ORG_ADMIN'],
          permissions: ['org:read', 'org:update'],
        },
      };

      // ORG_ADMIN passes any permission check
      expect(() => RbacGuard.assertPermission(adminReq, 'org:update')).not.toThrow();
      expect(() => RbacGuard.assertPermission(adminReq, 'any:arbitrary:perm')).not.toThrow();

      const memberReq = {
        headers: {},
        tenant: {
          id: '00000000-0000-0000-0000-000000000001',
          roles: ['SALES_ENGINEER'],
          permissions: ['quotation:create', 'lead:read'],
        },
      };

      // SALES_ENGINEER has quotation:create but not org:update
      expect(() => RbacGuard.assertPermission(memberReq, 'quotation:create')).not.toThrow();
      expect(() => RbacGuard.assertPermission(memberReq, 'org:update')).toThrow(ForbiddenError);
    });
  });
});

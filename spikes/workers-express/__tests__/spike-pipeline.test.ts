/**
 * Automora Workers Express Spike - Authentic Pipeline & RBAC Tests
 * Validates AuthGuard -> TenantContext (TX 1) -> RbacGuard -> QuotationService (TX 2)
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Express } from 'express';
import { Pool } from 'pg';
import { createSpikeApp } from '../src/app';
import {
  getSpikeTestPool,
  createSpikeTestUser,
  createSpikeTestOrgWithRole,
  generateTestJwt,
  TEST_JWT_SECRET,
} from './test-helpers';
import { User } from '../../../src/modules/organization/domain/entities/user';
import { Organization } from '../../../src/modules/organization/domain/entities/organization';
import { closeDatabasePool } from '../../../src/shared/infrastructure/database/connection-pool';

describe('Spike 4.1: Authentic Pipeline & Multi-Tenancy Invariants', () => {
  let pool: Pool;
  let app: Express;
  let adminUser: User;
  let salesUser: User;
  let pmUser: User;
  let testOrg: Organization;
  let adminToken: string;
  let salesToken: string;
  let pmToken: string;

  beforeAll(async () => {
    pool = getSpikeTestPool();
    app = createSpikeApp({ pool, jwtSecret: TEST_JWT_SECRET });

    // Seed test users
    adminUser = await createSpikeTestUser(pool, 'spike_admin');
    salesUser = await createSpikeTestUser(pool, 'spike_sales');
    pmUser = await createSpikeTestUser(pool, 'spike_pm');

    // Create organization and assign roles
    const orgFixture = await createSpikeTestOrgWithRole(
      pool,
      'spike-auth-org',
      adminUser,
      'ORG_ADMIN',
    );
    testOrg = orgFixture.organization;

    // Add salesUser as SALES_ENGINEER (has quotation:read_commercial)
    await createSpikeTestOrgWithRole(pool, 'spike-sales-dummy', salesUser, 'SALES_ENGINEER');
    // Also assign salesUser membership in testOrg
    const memberRepo = new (
      await import('../../../src/modules/organization/infrastructure/repositories/postgres-membership-repository')
    ).PostgresMembershipRepository();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [testOrg.id]);
      const salesMem = await memberRepo.createMembership(
        client,
        testOrg.id,
        salesUser.id,
        'ACTIVE',
      );
      const salesRole = await memberRepo.findRoleByCode(client, 'SALES_ENGINEER');
      if (salesRole) {
        await memberRepo.assignRole(client, testOrg.id, salesMem.id, salesRole.id);
      }

      // Add pmUser as PROJECT_MANAGER in testOrg (lacks quotation:read_commercial)
      const pmMem = await memberRepo.createMembership(client, testOrg.id, pmUser.id, 'ACTIVE');
      const pmRole = await memberRepo.findRoleByCode(client, 'PROJECT_MANAGER');
      if (pmRole) {
        await memberRepo.assignRole(client, testOrg.id, pmMem.id, pmRole.id);
      }
      await client.query('COMMIT');
    } finally {
      client.release();
    }

    adminToken = generateTestJwt(adminUser.id, adminUser.email);
    salesToken = generateTestJwt(salesUser.id, salesUser.email);
    pmToken = generateTestJwt(pmUser.id, pmUser.email);
  });

  afterAll(async () => {
    await closeDatabasePool();
  });

  describe('Authentication Lifecycle (AuthGuard)', () => {
    it('1. accepts valid JWT signature and claims', async () => {
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-organization-id', testOrg.id);
      expect(res.status).toBe(200);
    });

    it('2. rejects request with missing Authorization header (401)', async () => {
      const res = await request(app).get('/api/v1/quotations');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('3. rejects request with invalid JWT signature (401)', async () => {
      const badToken = generateTestJwt(adminUser.id, adminUser.email, {
        secret: 'invalid_secret_key_00000000000',
      });
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${badToken}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('4. rejects request with expired JWT token (401)', async () => {
      const expiredToken = generateTestJwt(adminUser.id, adminUser.email, { expiresIn: '-1s' });
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('Tenant Context & Membership Resolution (TX 1)', () => {
    it('5. rejects request when x-organization-id header is missing (400)', async () => {
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('6. rejects request when x-organization-id is not a valid UUID (400)', async () => {
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-organization-id', 'invalid-uuid-string');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('7. denies access when user has no membership in organization (403)', async () => {
      const foreignOrgId = 'a0000000-0000-0000-0000-000000000002';
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-organization-id', foreignOrgId);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('RBAC Authorization & Role Enforcement (RbacGuard)', () => {
    it('8. rejects user lacking required permission (403)', async () => {
      // pmUser has PROJECT_MANAGER role, which lacks quotation:read_commercial
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${pmToken}`)
        .set('x-organization-id', testOrg.id);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toContain('quotation:read_commercial');
    });

    it('9. accepts user possessing authorized catalog permission (200)', async () => {
      // salesUser has SALES_ENGINEER role, which possesses quotation:read_commercial
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${salesToken}`)
        .set('x-organization-id', testOrg.id);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('10. permits organization administrator full operational bypass (200)', async () => {
      // adminUser has ORG_ADMIN role, which bypasses individual permission assertions
      const res = await request(app)
        .get('/api/v1/quotations')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-organization-id', testOrg.id);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('11. verifies concurrent requests maintain strict tenant and auth isolation', async () => {
      const [r1, r2, r3] = await Promise.all([
        request(app)
          .get('/api/v1/quotations')
          .set('Authorization', `Bearer ${adminToken}`)
          .set('x-organization-id', testOrg.id),
        request(app)
          .get('/api/v1/quotations')
          .set('Authorization', `Bearer ${pmToken}`)
          .set('x-organization-id', testOrg.id),
        request(app).get('/health'),
      ]);

      expect(r1.status).toBe(200);
      expect(r2.status).toBe(403);
      expect(r3.status).toBe(200);
    });
  });
});

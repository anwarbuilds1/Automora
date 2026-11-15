/**
 * Automora Workers Express Spike - HTTP Bridge & Lifecycle Tests
 * Validates request parsing, streaming, error envelopes, and worker fetch bridge
 */

import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { Express } from 'express';
import { createSpikeApp } from '../src/app';
import worker from '../src/index';
import { TEST_JWT_SECRET } from './test-helpers';

describe('Spike 4.1: Express HTTP Bridge & Server Lifecycle', () => {
  let app: Express;

  beforeAll(() => {
    app = createSpikeApp({ jwtSecret: TEST_JWT_SECRET });
  });

  describe('Core Endpoints & Content Negotiation', () => {
    it('1. returns 200 healthy status on GET /health', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.runtime).toBe('cloudflare-workers');
      expect(res.body.timestamp).toBeDefined();
    });

    it('2. parses valid JSON request body on POST /api/v1/echo', async () => {
      const payload = { service: 'automation', tier: 'enterprise', count: 42 };
      const res = await request(app)
        .post('/api/v1/echo')
        .set('Content-Type', 'application/json')
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: payload });
    });

    it('3. rejects malformed JSON payloads with 400 INVALID_JSON', async () => {
      const res = await request(app)
        .post('/api/v1/echo')
        .set('Content-Type', 'application/json')
        .send('{"bad_json": true, missing_brace:');

      expect(res.status).toBe(400);
      expect(res.body.statusCode).toBe(400);
      expect(res.body.error.code).toBe('INVALID_JSON');
    });

    it('4. supports chunked streaming responses on GET /api/v1/stream', async () => {
      const res = await request(app).get('/api/v1/stream');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');
      expect(res.headers['transfer-encoding']).toBe('chunked');
      expect(res.text).toBe('chunk-1\nchunk-2\nchunk-end\n');
    });

    it('5. returns 404 NOT_FOUND for unregistered routes', async () => {
      const res = await request(app).get('/api/v1/unregistered-path');
      expect(res.status).toBe(404);
      expect(res.body.statusCode).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('Standardized Error Envelopes & RLS Mapping', () => {
    it('6. serializes UnauthorizedError to 401 UNAUTHORIZED', async () => {
      const res = await request(app).get('/api/v1/test/errors?type=unauthorized');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('7. serializes ForbiddenError to 403 FORBIDDEN', async () => {
      const res = await request(app).get('/api/v1/test/errors?type=forbidden');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('8. serializes ValidationError to 400 VALIDATION_ERROR', async () => {
      const res = await request(app).get('/api/v1/test/errors?type=validation');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('9. serializes ConflictError to 409 CONFLICT', async () => {
      const res = await request(app).get('/api/v1/test/errors?type=conflict');
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('10. maps PostgreSQL RLS error (SQLSTATE 42501) to 403 INSUFFICIENT_PRIVILEGE', async () => {
      const res = await request(app).get('/api/v1/test/errors?type=database_rls');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('INSUFFICIENT_PRIVILEGE');
    });

    it('11. serializes unexpected internal errors to 500 INTERNAL_SERVER_ERROR', async () => {
      const res = await request(app).get('/api/v1/test/errors?type=other');
      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    });
  });

  describe('Cloudflare Worker Native Bridge Simulation', () => {
    it('12. executes worker.fetch with execution context waitUntil', async () => {
      let backgroundExecuted = false;
      const ctx = {
        waitUntil: (promise: Promise<unknown>) => {
          promise.then(() => {
            backgroundExecuted = true;
          });
        },
        passThroughOnException: () => {},
      } as unknown as ExecutionContext;

      const env = {
        NODE_ENV: 'test',
        JWT_SECRET: TEST_JWT_SECRET,
        PORT: '3000',
      };

      // Construct a standard Fetch Request
      const fetchRequest = new Request('http://localhost:3000/health', {
        method: 'GET',
      });

      const response = await worker.fetch(fetchRequest, env, ctx);
      expect(response.status).toBe(200);

      const json = (await response.json()) as { status: string; runtime: string };
      expect(json.status).toBe('ok');
      expect(json.runtime).toBe('cloudflare-workers');

      // Wait a microtask tick for ctx.waitUntil to resolve
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(backgroundExecuted).toBe(true);
    });
  });
});

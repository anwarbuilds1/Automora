/**
 * Automora Workers Express Spike - Native Cloudflare Runtime Verification
 * Executes the actual Express application inside local workerd via Wrangler unstable_dev
 * Validates native bridge (cloudflare:node) without mock fallbacks
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'node:path';
import { unstable_dev } from 'wrangler';

type UnstableDevWorker = Awaited<ReturnType<typeof unstable_dev>>;

describe('Spike 4.1: Native workerd Runtime Verification (cloudflare:node)', () => {
  let worker: UnstableDevWorker;
  let origCwd: string;

  beforeAll(async () => {
    origCwd = process.cwd();
    const spikeDir = path.resolve(__dirname, '..');
    process.chdir(spikeDir);

    worker = await unstable_dev('src/index.ts', {
      config: 'wrangler.toml',
      experimental: { disableExperimentalWarning: true },
      ip: '127.0.0.1',
      local: true,
      logLevel: 'none',
    });
  }, 30000);

  afterAll(async () => {
    if (worker) {
      await worker.stop();
    }
    if (origCwd) {
      process.chdir(origCwd);
    }
  }, 30000);

  it('1. verifies worker startup and native bridge initialization in workerd', () => {
    expect(worker).toBeDefined();
    expect(worker.address).toBe('127.0.0.1');
    expect(typeof worker.port).toBe('number');
  });

  it('2. verifies GET request dispatch through native bridge to Express /health', async () => {
    const res = await worker.fetch('/health');
    expect(res.status).toBe(200);

    const data = (await res.json()) as { status: string; runtime: string };
    expect(data.status).toBe('ok');
    expect(data.runtime).toBe('cloudflare-workers');
  });

  it('3. verifies POST request and JSON body parsing inside workerd isolate', async () => {
    const payload = {
      event: 'pipeline_test',
      industrial_bus: 'MODBUS_TCP',
      node_id: 104,
    };
    const res = await worker.fetch('/api/v1/echo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as { received: typeof payload };
    expect(data.received).toEqual(payload);
  });

  it('4. verifies malformed JSON payload rejection in workerd isolate (400 INVALID_JSON)', async () => {
    const res = await worker.fetch('/api/v1/echo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"malformed_json": missing_closing_bracket',
    });

    expect(res.status).toBe(400);
    const data = (await res.json()) as {
      statusCode: number;
      error: { code: string };
    };
    expect(data.statusCode).toBe(400);
    expect(data.error.code).toBe('INVALID_JSON');
  });

  it('5. verifies typed domain error serialization in workerd isolate', async () => {
    // 401 Unauthorized
    const unauthRes = await worker.fetch('/api/v1/test/errors?type=unauthorized');
    expect(unauthRes.status).toBe(401);
    const unauthData = (await unauthRes.json()) as { error: { code: string } };
    expect(unauthData.error.code).toBe('UNAUTHORIZED');

    // 403 Forbidden
    const forbidRes = await worker.fetch('/api/v1/test/errors?type=forbidden');
    expect(forbidRes.status).toBe(403);
    const forbidData = (await forbidRes.json()) as { error: { code: string } };
    expect(forbidData.error.code).toBe('FORBIDDEN');

    // 404 Not Found
    const notFoundRes = await worker.fetch('/api/v1/test/errors?type=not_found');
    expect(notFoundRes.status).toBe(404);
    const notFoundData = (await notFoundRes.json()) as {
      error: { code: string };
    };
    expect(notFoundData.error.code).toBe('NOT_FOUND');
  });

  it('6. verifies HTTP headers and status codes for unregistered routes (404 NOT_FOUND)', async () => {
    const res = await worker.fetch('/api/v1/unregistered-route-test');
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');

    const data = (await res.json()) as {
      statusCode: number;
      error: { code: string };
    };
    expect(data.statusCode).toBe(404);
    expect(data.error.code).toBe('NOT_FOUND');
  });

  it('7. verifies concurrent request dispatch across distinct routes in workerd isolate', async () => {
    const requests = [
      worker.fetch('/health'),
      worker.fetch('/api/v1/echo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch: 1 }),
      }),
      worker.fetch('/api/v1/echo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batch: 2 }),
      }),
      worker.fetch('/api/v1/test/errors?type=unauthorized'),
      worker.fetch('/health'),
    ];

    const responses = await Promise.all(requests);
    expect(responses[0].status).toBe(200);
    expect(responses[1].status).toBe(200);
    expect(responses[2].status).toBe(200);
    expect(responses[3].status).toBe(401);
    expect(responses[4].status).toBe(200);

    const echo1 = (await responses[1].json()) as {
      received: { batch: number };
    };
    const echo2 = (await responses[2].json()) as {
      received: { batch: number };
    };
    expect(echo1.received.batch).toBe(1);
    expect(echo2.received.batch).toBe(2);
  });

  it('8. verifies chunked streaming responses through native bridge in workerd', async () => {
    const res = await worker.fetch('/api/v1/stream');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');

    const bodyText = await res.text();
    expect(bodyText).toBe('chunk-1\nchunk-2\nchunk-end\n');
  });
});

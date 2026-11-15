/**
 * Mock/Polyfill for 'cloudflare:node' in local Node.js / Vitest test runner
 */

export interface HttpServerHandlerOptions {
  port?: number;
}

export function httpServerHandler<Env = unknown>(options?: HttpServerHandlerOptions) {
  const port = options?.port ?? 3000;
  return {
    async fetch(request: Request, _env: Env, _ctx: ExecutionContext): Promise<Response> {
      return handleAsNodeRequest(request, port);
    },
  };
}

export async function handleAsNodeRequest(
  request: Request,
  portOrServer?: number | unknown,
): Promise<Response> {
  const port = typeof portOrServer === 'number' ? portOrServer : 3000;
  const url = new URL(request.url);
  const targetUrl = `http://127.0.0.1:${port}${url.pathname}${url.search}`;

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });

  const init: RequestInit = {
    method: request.method,
    headers,
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = await request.text();
  }

  return fetch(targetUrl, init);
}

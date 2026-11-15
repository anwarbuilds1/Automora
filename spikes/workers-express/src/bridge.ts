/**
 * Cloudflare Native HTTP Server Bridge Loader
 * Dynamically resolves cloudflare:node in workerd or falls back to local shim
 */

import type { HttpServerHandlerOptions } from './cloudflare-node-mock';

type HttpServerHandlerFn = (options?: HttpServerHandlerOptions) => {
  fetch: (request: Request, env: unknown, ctx: ExecutionContext) => Promise<Response>;
};

type HandleAsNodeRequestFn = (
  request: Request,
  portOrServer?: number | unknown,
) => Promise<Response>;

let resolvedHandler: HttpServerHandlerFn;
let resolvedHandleAsNode: HandleAsNodeRequestFn;

try {
  const cfNode = await import('cloudflare:node');
  resolvedHandler = cfNode.httpServerHandler;
  resolvedHandleAsNode = cfNode.handleAsNodeRequest;
} catch {
  const mock = await import('./cloudflare-node-mock');
  resolvedHandler = mock.httpServerHandler;
  resolvedHandleAsNode = mock.handleAsNodeRequest;
}

export const httpServerHandler = resolvedHandler;
export const handleAsNodeRequest = resolvedHandleAsNode;

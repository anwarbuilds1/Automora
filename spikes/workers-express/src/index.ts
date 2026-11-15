/**
 * Automora Workers Express Spike - Cloudflare Worker Entry Point
 * Native Cloudflare Node.js HTTP Bridge (cloudflare:node)
 */

import { httpServerHandler } from './bridge';
import { createSpikeApp } from './app';
import { Env } from './types';

const PORT = 3000;
const app = createSpikeApp();
app.listen(PORT);

/**
 * Primary Export: Cloudflare Native HTTP Server Bridge
 * Routes incoming Worker requests into the Express Node.js HTTP server.
 */
const defaultHandler = httpServerHandler({ port: PORT });

export default {
  /**
   * Primary fetch handler: delegates to native Cloudflare HTTP server bridge
   * while providing access to Worker ExecutionContext (ctx.waitUntil).
   */
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (env?.JWT_SECRET && !process.env.JWT_SECRET) {
      process.env.JWT_SECRET = env.JWT_SECRET;
    }

    // Demonstrate ExecutionContext lifecycle integration (background telemetry)
    ctx.waitUntil(
      Promise.resolve().then(() => {
        // Non-blocking background lifecycle hook
      }),
    );

    // Delegate to native Cloudflare HTTP server bridge
    return defaultHandler.fetch(request, env, ctx);
  },

  /**
   * Raw handler export for direct workerd integration
   */
  nativeHandler: defaultHandler,
};

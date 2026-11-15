declare module 'cloudflare:node' {
  export interface HttpServerHandlerOptions {
    port?: number;
  }

  export function httpServerHandler<Env = unknown>(
    options?: HttpServerHandlerOptions,
  ): {
    fetch: (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;
  };

  export function handleAsNodeRequest(
    request: Request,
    portOrServer?: number | unknown,
  ): Promise<Response>;
}

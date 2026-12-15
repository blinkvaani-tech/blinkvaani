import { onRequest } from "../functions/api/[[path]]";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BLINKVAANI_BACKEND_URL?: string;
  BLINKVAANI_PROXY_SECRET?: string;
};

/**
 * Cloudflare Worker entrypoint for Workers Builds (`Create an app` -> `npx wrangler deploy`).
 * Reuses the Pages Function proxy for `/api/*` and delegates everything else to static assets.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return onRequest({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};

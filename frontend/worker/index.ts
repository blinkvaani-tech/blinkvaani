import { onRequest } from "../functions/api/[[path]]";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BLINKVAANI_BACKEND_URL?: string;
  BLINKVAANI_PROXY_SECRET?: string;
  BLINKVAANI_CANONICAL_HOST?: string;
};

const CANONICAL_HOST = "www.blinkvaani.in";
const REDIRECTED_HOSTS = new Set(["blinkvaani.in", "blinkvaani.pages.dev"]);

/**
 * Cloudflare Worker entrypoint for Workers Builds (`Create an app` -> `npx wrangler deploy`).
 * - Proxies `/api/*` via the Pages Function implementation.
 * - Normalizes apex `blinkvaani.in`, HTTP, and production `blinkvaani.pages.dev` to `https://www.blinkvaani.in`.
 * - Returns genuine HTTP `404` HTML error responses (`X-Robots-Tag: noindex, nofollow`).
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return onRequest({ request, env });
    }

    const canonicalHost = (env.BLINKVAANI_CANONICAL_HOST || CANONICAL_HOST)
      .trim()
      .toLowerCase();
    const host = url.hostname.toLowerCase();
    const isProductionHttp =
      url.protocol === "http:" &&
      (host === canonicalHost || REDIRECTED_HOSTS.has(host));

    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (REDIRECTED_HOSTS.has(host) || isProductionHttp)
    ) {
      const target = `https://${canonicalHost}${url.pathname}${url.search}`;
      return Response.redirect(target, 301);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (
      assetResponse.status === 404 &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      const notFoundUrl = new URL("/404.html", url.origin);
      const notFoundPage = await env.ASSETS.fetch(new Request(notFoundUrl));
      const headers = new Headers(notFoundPage.headers);
      headers.set("Content-Type", "text/html; charset=utf-8");
      headers.set("X-Robots-Tag", "noindex, nofollow");
      headers.set("Cache-Control", "no-store");
      headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
      return new Response(request.method === "HEAD" ? null : notFoundPage.body, {
        status: 404,
        headers,
      });
    }
    return assetResponse;
  },
};

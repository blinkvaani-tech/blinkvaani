import { onRequest } from "../functions/api/[[path]]";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BLINKVAANI_BACKEND_URL?: string;
  BLINKVAANI_PROXY_SECRET?: string;
  BLINKVAANI_CANONICAL_HOST?: string;
};

const CANONICAL_HOST = "www.blinkvaani.in";
const REDIRECTED_HOSTS = new Set([
  "blinkvaani.in",
  "blinkvaani.pages.dev",
  "blinkvaani.blinkvaani-tech.workers.dev",
]);
const NOINDEX_PREFIXES = [
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
  "/guest",
  "/dashboard",
  "/caregiver",
  "/admin",
];

const STATIC_EXT_RE =
  /\.(?:js|css|wasm|png|jpg|jpeg|webp|svg|ico|json|webmanifest|txt|xml|task)$/i;

function normalizeCanonicalPath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "") || "/";
  }
  return pathname;
}

function isNoIndexPath(pathname: string): boolean {
  return NOINDEX_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/"),
  );
}

/**
 * Cloudflare Worker entrypoint for Workers Builds (`npx wrangler deploy`).
 * - Proxies `/api/*` via the Pages Function implementation.
 * - Normalizes apex `blinkvaani.in`, HTTP, preview/default hosts, and trailing slashes with 301 redirects to `https://www.blinkvaani.in`.
 * - Enforces `X-Robots-Tag` directives for indexable vs private/workspace routes and returns HTTP 404 HTML for unknown paths.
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
    const isLocalHost =
      host === "localhost" || host === "127.0.0.1" || host === "::1";
    const isProductionAlias =
      REDIRECTED_HOSTS.has(host) ||
      host.endsWith(".pages.dev") ||
      host.endsWith(".workers.dev");
    const isProductionHttp =
      url.protocol === "http:" && (host === canonicalHost || isProductionAlias);
    const normalizedPath = normalizeCanonicalPath(url.pathname);
    const hasTrailingSlashRedirect =
      url.pathname.length > 1 &&
      url.pathname.endsWith("/") &&
      !STATIC_EXT_RE.test(url.pathname);

    if (
      !isLocalHost &&
      (request.method === "GET" || request.method === "HEAD") &&
      (isProductionAlias ||
        isProductionHttp ||
        (host === canonicalHost && hasTrailingSlashRedirect))
    ) {
      const target = `https://${canonicalHost}${normalizedPath}${url.search}`;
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
      headers.set(
        "Permissions-Policy",
        "camera=(self), microphone=(), geolocation=()",
      );
      return new Response(
        request.method === "HEAD" ? null : notFoundPage.body,
        {
          status: 404,
          headers,
        },
      );
    }

    const headers = new Headers(assetResponse.headers);
    if (isNoIndexPath(normalizedPath)) {
      headers.set("X-Robots-Tag", "noindex, nofollow");
      headers.set("Cache-Control", "no-store");
    } else if (
      (headers.get("content-type") || "").toLowerCase().includes("text/html") &&
      assetResponse.status === 200
    ) {
      headers.set(
        "X-Robots-Tag",
        "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      );
    }
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};

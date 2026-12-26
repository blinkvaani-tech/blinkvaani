/**
 * Cloudflare Pages Function: same-origin /api/* reverse proxy to Render FastAPI backend.
 * Preserves SameSite=Strict HttpOnly cookies, Origin verification, and camera isolation.
 */
interface Env {
  BLINKVAANI_BACKEND_URL?: string;
  BLINKVAANI_PROXY_SECRET?: string;
}

type PagesContext = {
  request: Request;
  env: Env;
};

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const incomingUrl = new URL(request.url);

  // Remote server webcam endpoints are never exposed through the cloud proxy.
  if (
    request.headers.get("Upgrade")?.toLowerCase() === "websocket" ||
    incomingUrl.pathname === "/api/camera"
  ) {
    return new Response(
      JSON.stringify({
        detail:
          "Server webcam streaming is disabled on hosted domains. Use Browser MediaPipe or the local Windows desktop app.",
      }),
      {
        status: 403,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const backend = (env.BLINKVAANI_BACKEND_URL || "").trim().replace(/\/+$/, "");
  if (!backend) {
    return new Response(
      JSON.stringify({
        detail: "Cloud backend URL is not configured in Cloudflare Pages.",
        waking: false,
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const targetUrl = backend + incomingUrl.pathname + incomingUrl.search;
  const headers = new Headers();
  for (const key of [
    "accept",
    "accept-language",
    "content-type",
    "cookie",
    "origin",
    "x-blinkvaani",
    "x-blinkvaani-challenge",
  ]) {
    const val = request.headers.get(key);
    if (val) headers.set(key, val);
  }
  headers.set("x-blinkvaani-forwarded-host", incomingUrl.host);
  const clientIp = request.headers.get("CF-Connecting-IP");
  if (clientIp) headers.set("x-blinkvaani-client-ip", clientIp);
  const proxySecret = (env.BLINKVAANI_PROXY_SECRET || "").trim();
  if (proxySecret) {
    headers.set("x-blinkvaani-proxy-secret", proxySecret);
  }

  try {
    const hasBody = !["GET", "HEAD"].includes(request.method.toUpperCase());
    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: "manual",
    });

    if ([502, 503, 504].includes(upstream.status)) {
      const text = await upstream.text();
      if (!text.startsWith("{")) {
        return new Response(
          JSON.stringify({
            detail:
              "Cloud backend is starting up (503). Wait a moment and retry.",
            waking: true,
          }),
          {
            status: 503,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        );
      }
      return new Response(text, {
        status: upstream.status,
        headers: upstream.headers,
      });
    }

    const outHeaders = new Headers(upstream.headers);
    outHeaders.set("Cache-Control", "no-store");
    outHeaders.set("X-Robots-Tag", "noindex, nofollow");
    outHeaders.set("X-Content-Type-Options", "nosniff");
    outHeaders.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: outHeaders,
    });
  } catch {
    return new Response(
      JSON.stringify({
        detail:
          "Cloud backend is starting up (503). Guest communication tools remain available locally.",
        waking: true,
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }
}

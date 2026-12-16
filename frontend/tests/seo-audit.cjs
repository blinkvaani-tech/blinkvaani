/**
 * Comprehensive SEO audit verifying rendered metadata, canonicals, JSON-LD,
 * sitemap.xml, robots.txt, favicons, OG image, internal links, 404 status,
 * private isolation, camera permissions, and zero secret leaks.
 */
const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const pubDir = path.join(root, "frontend", "public");
const manifest = JSON.parse(
  fs.readFileSync(path.join(root, "blinkvaani", "seo_routes.json"), "utf8"),
);
const python =
  process.env.BLINK_PYTHON ||
  (fs.existsSync(path.join(root, ".blinkvaani-env", "Scripts", "python.exe"))
    ? path.join(root, ".blinkvaani-env", "Scripts", "python.exe")
    : "python3");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "blink-seo-audit-"));
const server = spawn(
  python,
  ["-m", "blinkvaani", "serve", "--local-mail", "--port", "0"],
  {
    cwd: root,
    env: {
      ...process.env,
      BLINKVAANI_DATA: temp,
      BLINKVAANI_SITE_URL: "https://www.blinkvaani.in",
      BLINKVAANI_HOST: "www.blinkvaani.in,blinkvaani.in,127.0.0.1,localhost",
      PYTHONIOENCODING: "utf-8",
    },
    windowsHide: true,
  },
);

let log = "";
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));

function matchTag(html, regex, label) {
  const m = html.match(regex);
  assert.ok(m && m[1], `Missing ${label}`);
  return m[1];
}

async function main() {
  const base = await require("./test-server.cjs")(server, temp, () => log);

  const indexablePages = manifest.pages.filter((p) => p.indexable);
  const nonIndexedPages = manifest.pages.filter((p) => !p.indexable);

  const seenTitles = new Set();
  const seenDescs = new Set();
  const seenCanonicals = new Set();
  const internalHrefs = new Set();

  for (const page of indexablePages) {
    const res = await fetch(base + page.path);
    assert.equal(res.status, 200, `Expected 200 for ${page.path}`);
    assert.equal(
      res.headers.get("permissions-policy"),
      "camera=(self), microphone=(), geolocation=()",
      `Missing camera permission header on ${page.path}`,
    );

    const html = await res.text();
    const title = matchTag(html, /<title>([^<]+)<\/title>/, `${page.path} title`);
    const desc = matchTag(
      html,
      /<meta name="description" content="([^"]+)"/,
      `${page.path} description`,
    );
    const canonical = matchTag(
      html,
      /<link rel="canonical" href="([^"]+)"/,
      `${page.path} canonical`,
    );
    const robots = matchTag(
      html,
      /<meta name="robots" content="([^"]+)"/,
      `${page.path} robots`,
    );
    assert.equal(robots, "index, follow", page.path);
    assert.ok(
      canonical.startsWith("https://www.blinkvaani.in"),
      `Canonical must use https://www.blinkvaani.in on ${page.path}, got ${canonical}`,
    );

    assert.ok(!seenTitles.has(title), `Duplicate title: ${title}`);
    assert.ok(!seenDescs.has(desc), `Duplicate description: ${desc}`);
    assert.ok(!seenCanonicals.has(canonical), `Duplicate canonical: ${canonical}`);
    seenTitles.add(title);
    seenDescs.add(desc);
    seenCanonicals.add(canonical);

    const h1Count = (html.match(/<h1>/g) || []).length;
    assert.equal(h1Count, 1, `Expected 1 H1 on ${page.path}, got ${h1Count}`);
    assert.ok(html.includes('hreflang="en-IN"'), `${page.path} hreflang en-IN`);
    assert.ok(html.includes('hreflang="x-default"'), `${page.path} hreflang x-default`);
    assert.ok(html.includes('property="og:image:width" content="1200"'), `${page.path} og:image:width`);
    assert.ok(html.includes('type="application/rss+xml"'), `${page.path} RSS alternate link`);
    assert.ok(html.includes("<h2>"), `${page.path} missing SSR H2 sections`);
    const wordCount = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .trim()
      .split(/\s+/).length;
    assert.ok(wordCount >= 65, `${page.path} initial SSR word count too thin (${wordCount})`);
    assert.ok(html.includes('property="og:title"'), `${page.path} og:title`);
    assert.ok(html.includes('property="og:description"'), `${page.path} og:description`);
    assert.ok(
      html.includes('property="og:image" content="https://www.blinkvaani.in/og-image.png"'),
      `${page.path} og:image`,
    );
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'), `${page.path} twitter card`);

    // Validate JSON-LD scripts
    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(ldMatches.length >= 1, `Expected JSON-LD on ${page.path}`);
    for (const m of ldMatches) {
      const parsed = JSON.parse(m[1]);
      assert.equal(parsed["@context"], "https://schema.org");
      assert.equal("aggregateRating" in parsed, false, "No invented ratings allowed");
      assert.equal("review" in parsed, false, "No invented reviews allowed");
    }

    // Collect internal hrefs
    for (const hrefMatch of html.matchAll(/<a[^>]+href="(\/[^"#]*)"/g)) {
      internalHrefs.add(hrefMatch[1]);
    }

    // Check matching built Cloudflare static HTML too
    const staticFile =
      page.path === "/"
        ? path.join(pubDir, "index.html")
        : path.join(pubDir, page.path.slice(1), "index.html");
    assert.ok(fs.existsSync(staticFile), `Missing built HTML: ${staticFile}`);
    const staticHtml = fs.readFileSync(staticFile, "utf8");
    assert.ok(staticHtml.includes(`<link rel="canonical" href="${canonical}"`), `Static mismatch on ${page.path}`);
  }

  // Non-indexed private / auth / guest pages
  for (const page of nonIndexedPages) {
    const res = await fetch(base + page.path);
    assert.equal(res.status, 200, page.path);
    assert.equal(
      res.headers.get("x-robots-tag"),
      "noindex, nofollow",
      `Missing X-Robots-Tag on ${page.path}`,
    );
    const html = await res.text();
    assert.ok(html.includes('<meta name="robots" content="noindex, nofollow" />'), page.path);
  }

  // Verify every internal link resolves cleanly
  for (const href of internalHrefs) {
    const r = await fetch(base + href);
    assert.equal(r.status, 200, `Broken internal link: ${href}`);
  }

  // Sitemap validation
  const sitemapRes = await fetch(base + "/sitemap.xml");
  assert.equal(sitemapRes.status, 200);
  assert.match(sitemapRes.headers.get("content-type") || "", /xml/);
  const sitemapBody = await sitemapRes.text();
  const locs = [...sitemapBody.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, indexablePages.length);
  for (const page of indexablePages) {
    const expected = "https://www.blinkvaani.in" + (page.path === "/" ? "/" : page.path);
    assert.ok(locs.includes(expected), `Missing from sitemap: ${expected}`);
  }
  for (const blocked of ["/login", "/register", "/guest", "/dashboard", "/caregiver", "/admin", "/api"]) {
    assert.ok(!locs.some((u) => u.includes(blocked)), `Private route in sitemap: ${blocked}`);
  }
  assert.ok(sitemapBody.includes("<image:loc>https://www.blinkvaani.in/og-image.png</image:loc>"), "Missing OG image in sitemap.xml");

  // RSS feed and llms.txt checks
  const feedRes = await fetch(base + "/feed.xml");
  assert.equal(feedRes.status, 200);
  const feedBody = await feedRes.text();
  assert.ok(feedBody.includes("<rss version=\"2.0\"") && feedBody.includes("<item>"), "Invalid RSS feed.xml");

  const llmsRes = await fetch(base + "/llms.txt");
  assert.equal(llmsRes.status, 200);
  const llmsBody = await llmsRes.text();
  assert.ok(llmsBody.includes("BlinkVaani AI") && llmsBody.includes("https://www.blinkvaani.in/research"), "Invalid llms.txt");

  // Verify Cloudflare Worker edge 301 canonicalization, trailing-slash redirect, and X-Robots-Tag enforcement
  const esbuild = require(path.join(root, "frontend", "node_modules", "esbuild"));
  const workerBundle = path.join(os.tmpdir(), `blink-worker-test-${process.pid}.cjs`);
  esbuild.buildSync({
    entryPoints: [path.join(root, "frontend", "worker", "index.ts")],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile: workerBundle,
  });
  try {
    const workerMod = require(workerBundle).default;
    const mockEnv = {
      ASSETS: {
        fetch: async (req) => {
          const u = new URL(req.url);
          if (u.pathname === "/404.html") {
            return new Response("<h1>Not found</h1>", { status: 200, headers: { "Content-Type": "text/html" } });
          }
          if (u.pathname === "/unknown-route") {
            return new Response("", { status: 404 });
          }
          return new Response("<h1>Page</h1>", { status: 200, headers: { "Content-Type": "text/html" } });
        },
      },
    };
    const rApex = await workerMod.fetch(new Request("https://blinkvaani.in/team"), mockEnv);
    assert.equal(rApex.status, 301);
    assert.equal(rApex.headers.get("location"), "https://www.blinkvaani.in/team");

    const rHttpSlash = await workerMod.fetch(new Request("http://blinkvaani.in/about/"), mockEnv);
    assert.equal(rHttpSlash.status, 301);
    assert.equal(rHttpSlash.headers.get("location"), "https://www.blinkvaani.in/about");

    const rWorkers = await workerMod.fetch(new Request("https://blinkvaani.blinkvaani-tech.workers.dev/features"), mockEnv);
    assert.equal(rWorkers.status, 301);
    assert.equal(rWorkers.headers.get("location"), "https://www.blinkvaani.in/features");

    const rCanonSlash = await workerMod.fetch(new Request("https://www.blinkvaani.in/research/"), mockEnv);
    assert.equal(rCanonSlash.status, 301);
    assert.equal(rCanonSlash.headers.get("location"), "https://www.blinkvaani.in/research");

    const rLogin = await workerMod.fetch(new Request("https://www.blinkvaani.in/login"), mockEnv);
    assert.equal(rLogin.status, 200);
    assert.equal(rLogin.headers.get("x-robots-tag"), "noindex, nofollow");

    const rPublic = await workerMod.fetch(new Request("https://www.blinkvaani.in/team"), mockEnv);
    assert.equal(rPublic.status, 200);
    assert.match(rPublic.headers.get("x-robots-tag") || "", /index, follow.*max-image-preview:large/);
  } finally {
    fs.rmSync(workerBundle, { force: true });
  }

  // Robots validation (allow crawler noindex inspection while disallowing /api/)
  const robotsRes = await fetch(base + "/robots.txt");
  assert.equal(robotsRes.status, 200);
  const robotsBody = await robotsRes.text();
  assert.ok(robotsBody.includes("Allow: /"));
  assert.ok(robotsBody.includes("Disallow: /api/"));
  assert.ok(robotsBody.includes("Sitemap: https://www.blinkvaani.in/sitemap.xml"));

  // Verify OG image & favicons load cleanly
  for (const asset of [
    "/favicon.ico",
    "/favicon.svg",
    "/favicon-48x48.png",
    "/apple-touch-icon.png",
    "/android-chrome-192x192.png",
    "/android-chrome-512x512.png",
    "/site.webmanifest",
    "/og-image.png",
  ]) {
    const r = await fetch(base + asset);
    assert.equal(r.status, 200, `Missing asset: ${asset}`);
    const buf = Buffer.from(await r.arrayBuffer());
    assert.ok(buf.length > 0, `Empty asset: ${asset}`);
    if (asset.endsWith(".png")) {
      assert.equal(buf.slice(0, 4).toString("hex"), "89504e47", `Invalid PNG: ${asset}`);
    }
  }

  // Genuine 404 + private API guard
  const missingRes = await fetch(base + "/nonexistent-blinkvaani-route-404");
  assert.equal(missingRes.status, 404, "Unknown route must return HTTP 404");
  assert.equal(missingRes.headers.get("x-robots-tag"), "noindex, nofollow");

  const apiHealth = await fetch(base + "/api/health");
  assert.equal(apiHealth.status, 200);
  assert.equal(apiHealth.headers.get("x-robots-tag"), "noindex, nofollow");

  const portalRes = await fetch(base + "/api/portal");
  assert.equal(portalRes.status, 401);

  // Confirm Cloudflare _headers contains expected headers & no secrets appear in app.js
  const builtHeaders = fs.readFileSync(path.join(pubDir, "_headers"), "utf8");
  assert.ok(builtHeaders.includes("Permissions-Policy: camera=(self), microphone=(), geolocation=()"));
  assert.ok(builtHeaders.includes("X-Robots-Tag: noindex, nofollow"));

  const jsFiles = [
    path.join(pubDir, "app.js"),
    ...(fs.existsSync(path.join(pubDir, "chunks"))
      ? fs
          .readdirSync(path.join(pubDir, "chunks"))
          .filter((f) => f.endsWith(".js"))
          .map((f) => path.join(pubDir, "chunks", f))
      : []),
  ];
  const forbiddenPatterns = [
    /\bre_[A-Za-z0-9_]{20,}/,
    /\bnpg_[A-Za-z0-9]{8,}/,
    /postgresql:\/\/neondb_owner/,
    /BLINKVAANI_POSTGRES_URL/,
    /BLINKVAANI_PROXY_SECRET/,
    /BLINKVAANI_ADMIN_PASSWORD/,
  ];
  for (const jsFile of jsFiles) {
    const jsText = fs.readFileSync(jsFile, "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(jsText),
        false,
        `Potential secret leaked in ${path.basename(jsFile)}: ${pattern}`,
      );
    }
  }

  console.log(
    `PASS: SEO audit verified (${indexablePages.length} indexable URLs, ${nonIndexedPages.length} noindex routes, favicons, OG card, JSON-LD, sitemap, robots.txt, 404 status, headers, and isolation).`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (server.exitCode === null) {
      const exited = new Promise((r) => server.once("exit", r));
      if (fs.existsSync(path.join(temp, "service.json"))) {
        execFileSync(python, ["-m", "blinkvaani", "stop"], {
          cwd: root,
          env: { ...process.env, BLINKVAANI_DATA: temp },
          windowsHide: true,
        });
      } else server.kill();
      await exited;
    }
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
  });

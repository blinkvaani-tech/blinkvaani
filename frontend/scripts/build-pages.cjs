/**
 * Prepares frontend/public for Cloudflare Workers/Pages edge hosting AND syncs
 * SEO route metadata into blinkvaani/seo_routes.json for FastAPI SSR parity:
 * 1. Compiles TypeScript SEO config (src/seo.ts + src/seo-config.ts) as single source of truth.
 * 2. Copies MediaPipe runtime WASM binaries (<25 MiB per file).
 * 3. Copies approved team/college image assets if placed in ../assets.
 * 4. Prerenders crawlable semantic HTML pages, 404.html, robots.txt, sitemap.xml, and _headers.
 */
const esbuild = require("esbuild");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const frontendRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(frontendRoot, "..");
const pubDir = path.join(frontendRoot, "public");
const siteUrl = (
  process.env.BLINKVAANI_SITE_URL || "https://www.blinkvaani.in"
)
  .trim()
  .replace(/\/+$/, "");

const gscToken = (process.env.BLINKVAANI_GSC_VERIFICATION || "").trim();
const bingToken = (process.env.BLINKVAANI_BING_VERIFICATION || "").trim();

const tmpSeoBundle = path.join(
  os.tmpdir(),
  `blinkvaani-seo-build-${process.pid}.cjs`,
);
esbuild.buildSync({
  entryPoints: [path.join(frontendRoot, "src", "seo.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: tmpSeoBundle,
});
const seoMod = require(tmpSeoBundle);
const tmpConfigBundle = path.join(
  os.tmpdir(),
  `blinkvaani-seo-cfg-${process.pid}.cjs`,
);
esbuild.buildSync({
  entryPoints: [path.join(frontendRoot, "src", "seo-config.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: tmpConfigBundle,
});
const seoConfig = require(tmpConfigBundle);
fs.rmSync(tmpSeoBundle, { force: true });
fs.rmSync(tmpConfigBundle, { force: true });

const PUBLIC_PAGES = seoConfig.PUBLIC_SEO_PAGES;
const NONINDEXED_PAGES = seoConfig.NONINDEXED_SEO_PAGES;
const RESOURCE_ARTICLES = seoConfig.RESOURCE_ARTICLES;
const FAQ_ITEMS = seoConfig.FAQ_ITEMS;

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderSemanticBody(page) {
  const nav = PUBLIC_PAGES.filter((p) => !p.article && p.path !== "/privacy")
    .map((p) => `<a href="${esc(p.path)}">${esc(p.breadcrumbLabel || p.heading)}</a>`)
    .join(" · ");

  let extra = "";
  if (page.path === "/") {
    const guideLinks = RESOURCE_ARTICLES.map(
      (a) => `<li><a href="${esc(a.path)}">${esc(a.title)}</a> — ${esc(a.summary)}</li>`,
    ).join("");
    extra =
      `<section><h2>How BlinkVaani Works</h2><p>Blink deliberately using webcam Eye Aspect Ratio detection to compose ITU Morse text and spoken English, Hindi, or Marathi voice.</p></section>` +
      `<section><h2>Educational Guides &amp; Machine Learning</h2><ul>${guideLinks}</ul></section>` +
      `<section><a href="/login">Let's Start</a> · <a href="/guest">Try as Guest</a> · <a href="/faq">FAQ</a></section>`;
  } else if (page.article) {
    extra =
      page.article.sections
        .map(
          (sec) =>
            `<section><h2>${esc(sec.heading)}</h2>${sec.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</section>`,
        )
        .join("") +
      `<p>Author: ${esc(page.article.author)} · Updated ${esc(page.article.updatedAt)}</p>`;
  } else if (page.path === "/resources") {
    extra = `<ul>${RESOURCE_ARTICLES.map((a) => `<li><a href="${esc(a.path)}">${esc(a.title)}</a> — ${esc(a.summary)}</li>`).join("")}</ul>`;
  } else if (page.path === "/faq") {
    extra = FAQ_ITEMS.map(
      (item) => `<section><h2>${esc(item.question)}</h2><p>${esc(item.answer)}</p></section>`,
    ).join("");
  }

  return (
    `<div class="site"><header class="pub-header"><div class="pub-nav-inner">` +
    `<a href="/" class="pub-logo"><span>BlinkVaani</span> <em>AI</em></a>` +
    `<nav aria-label="Primary">${nav}</nav>` +
    `</div></header>` +
    `<main id="main-content" class="pub-main">` +
    `<h1>${esc(page.heading)}</h1><p>${esc(page.summary)}</p>${extra}` +
    `</main>` +
    `<footer class="pub-footer"><p>BlinkVaani AI · Your Eyes. Your Voice. · Sharadchandra Pawar College of Engineering and Technology, SPPU (2026–2027) · <a href="/privacy">Privacy &amp; Terms</a></p></footer></div>`
  );
}

function renderHtml(page) {
  const canonical = seoMod.canonicalUrlFor(page.path, siteUrl);
  const tags = seoMod.socialMetaTags(page, siteUrl);
  const ld = seoMod.buildStructuredData(page, siteUrl);
  const ldScripts = ld
    .map(
      (obj) =>
        `    <script type="application/ld+json">${JSON.stringify(obj).replaceAll("<", "\\u003c")}</script>`,
    )
    .join("\n");
  const verificationMeta = [
    gscToken ? `    <meta name="google-site-verification" content="${esc(gscToken)}" />` : "",
    bingToken ? `    <meta name="msvalidate.01" content="${esc(bingToken)}" />` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const bodyShell = page.indexable
    ? renderSemanticBody(page)
    : `<main id="main-content" class="pub-main"><h1>${esc(page.heading)}</h1><p>${esc(page.summary)}</p><p><a href="/">Back to homepage</a></p></main>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="theme-color" content="#0F172A" />
    <title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.description)}" />
    <meta name="robots" content="${tags.robots}" />
    <link rel="canonical" href="${esc(canonical)}" />
${verificationMeta ? verificationMeta + "\n" : ""}    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.description)}" />
    <meta property="og:type" content="${page.ogType || "website"}" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:site_name" content="BlinkVaani AI" />
    <meta property="og:image" content="${esc(tags.image)}" />
    <meta property="og:image:alt" content="${esc(tags.imageAlt)}" />
    <meta property="og:locale" content="${tags.locale}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(page.title)}" />
    <meta name="twitter:description" content="${esc(page.description)}" />
    <meta name="twitter:image" content="${esc(tags.image)}" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/favicon-48x48.png" type="image/png" sizes="48x48" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
    <link rel="manifest" href="/site.webmanifest" />
    <link rel="stylesheet" href="/style.css" />
    <link rel="stylesheet" href="/workspace.css" />
    <link rel="stylesheet" href="/public.css" />
${ldScripts ? ldScripts + "\n" : ""}  </head>
  <body>
    <div id="root" data-initial-path="${esc(page.path)}">${bodyShell}</div>
    <script type="module" src="/app.js"></script>
  </body>
</html>
`;
}

function renderNotFoundHtml() {
  const cfg = seoMod.buildNotFoundPageConfig(siteUrl);
  const ogImg = `${siteUrl}${seoConfig.SOCIAL_IMAGE_PATH}`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="theme-color" content="#0F172A" />
    <title>${esc(cfg.title)}</title>
    <meta name="description" content="${esc(cfg.description)}" />
    <meta name="robots" content="noindex, nofollow" />
    <meta property="og:image" content="${esc(ogImg)}" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="manifest" href="/site.webmanifest" />
    <link rel="stylesheet" href="/style.css" />
    <link rel="stylesheet" href="/workspace.css" />
    <link rel="stylesheet" href="/public.css" />
  </head>
  <body>
    <div class="site">
      <main id="main-content" class="pub-main">
        <article class="pub-card" style="max-width:680px;margin:48px auto;">
          <span class="pub-kicker">HTTP 404</span>
          <h1>${esc(cfg.heading)}</h1>
          <p>${esc(cfg.description)}</p>
          <div class="pub-cta-row">
            <a href="/" class="pub-btn-primary">Back to Homepage →</a>
            <a href="/guest" class="pub-btn-secondary">Try as Guest</a>
            <a href="/resources" class="pub-btn-outline">Browse Guides</a>
          </div>
        </article>
      </main>
    </div>
  </body>
</html>
`;
}

function copyTree(src, dest, extensions) {
  if (!fs.existsSync(src)) return 0;
  let copied = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copied += copyTree(srcPath, destPath, extensions);
    } else if (
      entry.isFile() &&
      (!extensions || extensions.includes(path.extname(entry.name).toLowerCase()))
    ) {
      fs.mkdirSync(dest, { recursive: true });
      fs.copyFileSync(srcPath, destPath);
      copied += 1;
    }
  }
  return copied;
}

// 1. Copy MediaPipe WASM files from @mediapipe/tasks-vision
const mpSrc = path.join(
  frontendRoot,
  "node_modules",
  "@mediapipe",
  "tasks-vision",
  "wasm",
);
const mpDest = path.join(pubDir, "mediapipe", "wasm");
const wasmCount = copyTree(mpSrc, mpDest, [".js", ".wasm"]);
const CLOUDFLARE_MAX_ASSET_BYTES = 25 * 1024 * 1024;
for (const requiredFile of [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_module_internal.js",
  "vision_wasm_module_internal.wasm",
]) {
  const target = path.join(mpDest, requiredFile);
  if (!fs.existsSync(target)) {
    throw new Error(`Missing MediaPipe WASM asset: ${target}`);
  }
  const size = fs.statSync(target).size;
  if (size <= 0 || size >= CLOUDFLARE_MAX_ASSET_BYTES) {
    throw new Error(
      `Invalid MediaPipe asset size (${size} bytes) for ${requiredFile}`,
    );
  }
}

// 2. Copy approved web images from repo-level assets/ into public/assets/
const assetCount = copyTree(
  path.join(repoRoot, "assets"),
  path.join(pubDir, "assets"),
  [".webp", ".png", ".jpg", ".jpeg", ".svg"],
);

// Clean prerendered route folders (preserve tracked public files)
for (const oldDir of ["resources"]) {
  fs.rmSync(path.join(pubDir, oldDir), { recursive: true, force: true });
}

// 3. Prerender static pages for Cloudflare Workers/Pages
for (const page of [...PUBLIC_PAGES, ...NONINDEXED_PAGES]) {
  const htmlOut = renderHtml(page);
  if (page.path === "/") {
    fs.writeFileSync(path.join(pubDir, "index.html"), htmlOut, "utf8");
  } else {
    const dir = path.join(pubDir, page.path.slice(1));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), htmlOut, "utf8");
  }
}
fs.writeFileSync(path.join(pubDir, "404.html"), renderNotFoundHtml(), "utf8");

// 4. Write robots.txt, sitemap.xml, and Cloudflare _headers
const robotsTxt = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /api/",
  `Sitemap: ${siteUrl}/sitemap.xml`,
].join("\n") + "\n";
fs.writeFileSync(path.join(pubDir, "robots.txt"), robotsTxt, "utf8");

const sitemapXml =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  PUBLIC_PAGES.map(
    (p) =>
      `  <url><loc>${esc(seoMod.canonicalUrlFor(p.path, siteUrl))}</loc>${p.lastmod ? `<lastmod>${esc(p.lastmod)}</lastmod>` : ""}<changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority></url>`,
  ).join("\n") +
  "\n</urlset>\n";
fs.writeFileSync(path.join(pubDir, "sitemap.xml"), sitemapXml, "utf8");

const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://unpkg.com https://cdn.jsdelivr.net https://static.cloudflareinsights.com https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws://127.0.0.1:* ws://localhost:* wss://127.0.0.1:* wss://localhost:* https://unpkg.com https://cdn.jsdelivr.net https://storage.googleapis.com https://cloudflareinsights.com https://www.google-analytics.com https://blinkvaani.in https://www.blinkvaani.in; frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

const noIndexBlock = NONINDEXED_PAGES.flatMap((p) => [
  `${p.path}`,
  `  X-Robots-Tag: noindex, nofollow`,
  `  Cache-Control: no-store`,
  ``,
  `${p.path}/*`,
  `  X-Robots-Tag: noindex, nofollow`,
  `  Cache-Control: no-store`,
  ``,
]).join("\n");

const headersFile = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(self), microphone=(), geolocation=()
  Content-Security-Policy: ${CSP}

${noIndexBlock}/404.html
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store

/api/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store

/chunks/*
  Cache-Control: public, max-age=31536000, immutable

/mediapipe/*
  Cache-Control: public, max-age=604800

/assets/*
  Cache-Control: public, max-age=86400
`;
fs.writeFileSync(path.join(pubDir, "_headers"), headersFile, "utf8");

// 5. Export synced SEO route manifest for FastAPI (blinkvaani/public_web.py)
const manifestOut = {
  canonical_origin: seoConfig.CANONICAL_ORIGIN,
  social_image_path: seoConfig.SOCIAL_IMAGE_PATH,
  social_image_alt: seoConfig.SOCIAL_IMAGE_ALT,
  pages: [...PUBLIC_PAGES, ...NONINDEXED_PAGES].map((p) => ({
    ...p,
    structured_data_default: seoMod.buildStructuredData(p, seoConfig.CANONICAL_ORIGIN),
  })),
  articles: RESOURCE_ARTICLES,
  faq_items: FAQ_ITEMS,
};
fs.writeFileSync(
  path.join(repoRoot, "blinkvaani", "seo_routes.json"),
  JSON.stringify(manifestOut, null, 2) + "\n",
  "utf8",
);

console.log(
  `Cloudflare build ready: ${wasmCount} MediaPipe WASM files, ${assetCount} image assets, ${PUBLIC_PAGES.length + NONINDEXED_PAGES.length} HTML routes + 404.html.`,
);

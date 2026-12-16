/**
 * Prepares frontend/public for Cloudflare Workers/Pages edge hosting AND syncs
 * SEO route metadata into blinkvaani/seo_routes.json for FastAPI SSR parity:
 * 1. Compiles TypeScript SEO config (src/seo.ts + src/seo-config.ts) as single source of truth.
 * 2. Copies MediaPipe runtime WASM binaries (<25 MiB per file).
 * 3. Copies approved team/college image assets if placed in ../assets.
 * 4. Prerenders crawlable semantic HTML pages, 404.html, robots.txt, sitemap.xml, and _headers.
 */
const crypto = require("node:crypto");
const esbuild = require("esbuild");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const frontendRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(frontendRoot, "..");
const pubDir = path.join(frontendRoot, "public");
const siteUrl = (
  process.env.BLINKVAANI_SITE_URL || "https://blinkvaani.in"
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
const tmpSemanticBundle = path.join(
  os.tmpdir(),
  `blinkvaani-seo-sem-${process.pid}.cjs`,
);
esbuild.buildSync({
  entryPoints: [path.join(frontendRoot, "src", "seo-semantic.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: tmpSemanticBundle,
});
const seoSemantic = require(tmpSemanticBundle);

const tmpArticlesBundle = path.join(
  os.tmpdir(),
  `blinkvaani-seo-art-${process.pid}.cjs`,
);
esbuild.buildSync({
  entryPoints: [path.join(frontendRoot, "src", "seo-articles.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: tmpArticlesBundle,
});
const seoArticles = require(tmpArticlesBundle);

fs.rmSync(tmpSeoBundle, { force: true });
fs.rmSync(tmpConfigBundle, { force: true });
fs.rmSync(tmpSemanticBundle, { force: true });
fs.rmSync(tmpArticlesBundle, { force: true });

const RESOURCE_ARTICLES = seoArticles.FULL_RESOURCE_ARTICLES;
const PUBLIC_PAGES = seoConfig.PUBLIC_SEO_PAGES.map((p) => {
  if (!p.article) return p;
  const full = RESOURCE_ARTICLES.find((a) => a.slug === p.article.slug);
  return full ? { ...p, article: full } : p;
});
const NONINDEXED_PAGES = seoConfig.NONINDEXED_SEO_PAGES;
const FAQ_ITEMS = seoConfig.FAQ_ITEMS;
const SEMANTIC_SECTIONS = seoSemantic.PUBLIC_SEMANTIC_SECTIONS || {};
const indexNowKey = (process.env.BLINKVAANI_INDEXNOW_KEY || "").trim();

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderSectionList(sections) {
  return (sections || [])
    .map((sec) => {
      const paras = (sec.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("");
      const items = (sec.items || []).length
        ? `<ul>${sec.items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`
        : "";
      const links = (sec.links || []).length
        ? `<p>${sec.links.map((lnk) => `<a href="${esc(lnk.path)}">${esc(lnk.label)}</a>`).join(" · ")}</p>`
        : "";
      return `<section><h2>${esc(sec.heading)}</h2>${paras}${items}${links}</section>`;
    })
    .join("");
}

function renderSemanticBody(page) {
  const nav = PUBLIC_PAGES.filter((p) => !p.article && p.path !== "/privacy")
    .map((p) => `<a href="${esc(p.path)}">${esc(p.breadcrumbLabel || p.heading)}</a>`)
    .join(" · ");

  let extra = "";
  if (page.article) {
    const related = (page.article.relatedPaths || []).length
      ? `<nav aria-label="Related guides"><p>${page.article.relatedPaths.map((lnk) => `<a href="${esc(lnk.path)}">${esc(lnk.label)}</a>`).join(" · ")}</p></nav>`
      : "";
    extra =
      page.article.sections
        .map(
          (sec) =>
            `<section><h2>${esc(sec.heading)}</h2>${sec.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</section>`,
        )
        .join("") +
      `<p>Author: ${esc(page.article.author)} · Updated ${esc(page.article.updatedAt)}</p>${related}`;
  } else if (page.path === "/resources") {
    const sections = renderSectionList(SEMANTIC_SECTIONS["/resources"]);
    const articles = RESOURCE_ARTICLES.map(
      (a) =>
        `<li><a href="${esc(a.path)}">${esc(a.title)}</a> — ${esc(a.summary)}</li>`,
    ).join("");
    extra = `${sections}<section><h2>Educational Articles &amp; Guides</h2><ul>${articles}</ul></section>`;
  } else if (page.path === "/faq") {
    extra =
      FAQ_ITEMS.map(
        (item) => `<section><h2>${esc(item.question)}</h2><p>${esc(item.answer)}</p></section>`,
      ).join("") +
      `<nav aria-label="Related resources"><p><a href="/guest">Try Communication Studio as Guest</a> · <a href="/how-it-works">How BlinkVaani Works</a> · <a href="/resources">Browse All Guides</a></p></nav>`;
  } else {
    extra = renderSectionList(SEMANTIC_SECTIONS[page.path]);
    if (page.path === "/") {
      const guideLinks = RESOURCE_ARTICLES.map(
        (a) => `<li><a href="${esc(a.path)}">${esc(a.title)}</a> — ${esc(a.summary)}</li>`,
      ).join("");
      extra += `<section><h2>Technical Eye-Blink &amp; Machine Learning Guides</h2><ul>${guideLinks}</ul></section>`;
    }
  }

  const heroHtml =
    page.path === "/"
      ? `<section class="pub-hero"><div><span class="pub-kicker">BlinkVaani AI · Your Eyes. Your Voice.</span><h1>${esc(page.heading)}</h1><p class="pub-hero-sub">${esc(page.summary)}</p><div class="pub-cta-row"><a href="/login" class="pub-btn-primary">Let's Start →</a><a href="/guest" class="pub-btn-secondary">Try as Guest</a></div></div></section>`
      : `<h1>${esc(page.heading)}</h1><p class="pub-lead">${esc(page.summary)}</p>`;

  return (
    `<div class="site"><header class="pub-header"><div class="pub-nav-inner">` +
    `<a href="/" class="pub-logo"><span>BlinkVaani</span> <em>AI</em></a>` +
    `<nav aria-label="Primary">${nav}</nav>` +
    `</div></header>` +
    `<main id="main-content" class="pub-main">` +
    `${heroHtml}${extra}` +
    `</main>` +
    `<footer class="pub-footer"><p>BlinkVaani AI · Your Eyes. Your Voice. · Sharadchandra Pawar College of Engineering and Technology, Someshwarnagar, Baramati (SPPU, 2026–2027) · <a href="/about">About</a> · <a href="/features">Features</a> · <a href="/how-it-works">How It Works</a> · <a href="/research">Research</a> · <a href="/team">Team</a> · <a href="/faq">FAQ</a> · <a href="/contact">Contact</a> · <a href="/privacy">Privacy &amp; Terms</a></p></footer></div>`
  );
}

const WORKSPACE_PATHS = new Set(["/guest", "/dashboard", "/caregiver", "/admin"]);
const chunksDir = path.join(pubDir, "chunks");
const appChunkFile = fs
  .readdirSync(chunksDir)
  .find((name) => /^app-[A-Z0-9]+\.js$/i.test(name));
if (!appChunkFile) {
  throw new Error(
    "Missing hashed esbuild entry chunks/app-*.js inside frontend/public/chunks",
  );
}
const subpagesChunkFile = fs
  .readdirSync(chunksDir)
  .find((name) => /^public-subpages-[A-Z0-9]+\.js$/i.test(name));
const authChunkFile = fs
  .readdirSync(chunksDir)
  .find((name) => /^auth-pages-[A-Z0-9]+\.js$/i.test(name));
const AUTH_PATHS = new Set([
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
]);
const appEntryHref = `/chunks/${appChunkFile}`;
const appEntryCode = fs.readFileSync(path.join(chunksDir, appChunkFile), "utf8");
const staticChunkHrefs = Array.from(
  new Set(
    [...appEntryCode.matchAll(/from\s*["']\.\/([^"']+\.js)["']/g)].map(
      (m) => `/chunks/${m[1]}`,
    ),
  ),
);
const preloadHrefs = [appEntryHref, ...staticChunkHrefs];
const modulePreloadTagsFor = (routePath) => {
  const extra = [];
  if (
    subpagesChunkFile &&
    routePath !== "/" &&
    !WORKSPACE_PATHS.has(routePath) &&
    !AUTH_PATHS.has(routePath)
  ) {
    extra.push(`/chunks/${subpagesChunkFile}`);
  } else if (authChunkFile && AUTH_PATHS.has(routePath)) {
    extra.push(`/chunks/${authChunkFile}`);
  }
  return [...preloadHrefs, ...extra]
    .map((href) => `    <link rel="modulepreload" href="${href}" />`)
    .join("\n");
};
fs.writeFileSync(path.join(pubDir, "app.js"), `import ".${appEntryHref}";\n`, "utf8");

const publicCssRaw = fs.readFileSync(path.join(pubDir, "public.css"), "utf8");
const styleCssRaw = fs.readFileSync(path.join(pubDir, "style.css"), "utf8");
const workspaceCssRaw = fs.readFileSync(path.join(pubDir, "workspace.css"), "utf8");
const minPublicCss = esbuild
  .transformSync(publicCssRaw, { loader: "css", minify: true })
  .code.trim()
  .replaceAll("</style>", "<\\/style>");
const minWorkspaceCss = esbuild
  .transformSync(`${styleCssRaw}\n${workspaceCssRaw}\n${publicCssRaw}`, {
    loader: "css",
    minify: true,
  })
  .code.trim();
const wsCssHash = crypto
  .createHash("sha256")
  .update(minWorkspaceCss)
  .digest("hex")
  .slice(0, 8);
const wsCssHref = `/chunks/workspace-${wsCssHash}.css`;
fs.writeFileSync(
  path.join(chunksDir, `workspace-${wsCssHash}.css`),
  minWorkspaceCss,
  "utf8",
);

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
  const hreflangLinks = page.indexable
    ? [
        `    <link rel="alternate" hreflang="en-IN" href="${esc(canonical)}" />`,
        `    <link rel="alternate" hreflang="en" href="${esc(canonical)}" />`,
        `    <link rel="alternate" hreflang="x-default" href="${esc(canonical)}" />`,
      ].join("\n") + "\n"
    : "";
  const articleMeta = page.article
    ? [
        `    <meta property="article:published_time" content="${esc(page.article.publishedAt)}" />`,
        `    <meta property="article:modified_time" content="${esc(page.article.updatedAt)}" />`,
        `    <meta property="article:section" content="${esc(page.article.kicker)}" />`,
      ].join("\n") + "\n"
    : "";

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
    <meta name="author" content="BlinkVaani AI Project Team" />
    <meta name="robots" content="${tags.robots}" />
    <link rel="canonical" href="${esc(canonical)}" />
${hreflangLinks}${verificationMeta ? verificationMeta + "\n" : ""}    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.description)}" />
    <meta property="og:type" content="${page.ogType || "website"}" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:site_name" content="BlinkVaani AI" />
    <meta property="og:image" content="${esc(tags.image)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(tags.imageAlt)}" />
    <meta property="og:locale" content="${tags.locale}" />
    <meta property="og:locale:alternate" content="hi_IN" />
    <meta property="og:locale:alternate" content="mr_IN" />
${articleMeta}    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(page.title)}" />
    <meta name="twitter:description" content="${esc(page.description)}" />
    <meta name="twitter:image" content="${esc(tags.image)}" />
    <link rel="alternate" type="application/rss+xml" title="BlinkVaani AI Guides &amp; Updates" href="${esc(siteUrl)}/feed.xml" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/favicon-48x48.png" type="image/png" sizes="48x48" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
    <link rel="manifest" href="/site.webmanifest" />
${
  WORKSPACE_PATHS.has(page.path)
    ? `    <link rel="stylesheet" href="${wsCssHref}" />`
    : `    <style>${minPublicCss}</style>\n    <meta name="blinkvaani-workspace-css" content="${wsCssHref}" />`
}
${modulePreloadTagsFor(page.path)}
${ldScripts ? ldScripts + "\n" : ""}  </head>
  <body>
    <div id="root" data-initial-path="${esc(page.path)}">${bodyShell}</div>
    <script type="module" src="${appEntryHref}"></script>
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
    <style>${minPublicCss}</style>
    <meta name="blinkvaani-workspace-css" content="${wsCssHref}" />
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

// 4. Write robots.txt, image-aware sitemap.xml, feed.xml, llms.txt, optional IndexNow key file, and Cloudflare _headers
const robotsTxt = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /api/",
  `Sitemap: ${siteUrl}/sitemap.xml`,
].join("\n") + "\n";
fs.writeFileSync(path.join(pubDir, "robots.txt"), robotsTxt, "utf8");

function imagesForSitemapPage(page) {
  const images = [];
  if (["/", "/about", "/features", "/how-it-works", "/research", "/team"].includes(page.path) || page.article) {
    images.push({
      loc: `${siteUrl}/og-image.png`,
      title: page.title,
    });
  }
  if (page.path === "/team") {
    for (const memberFile of [
      ["chavan-bhumika.webp", "Bhumika Vilas Chavan — BlinkVaani AI Computer Engineering"],
      ["jadhav-trupti.webp", "Trupti Vitthal Jadhav — BlinkVaani AI Computer Engineering"],
    ]) {
      if (fs.existsSync(path.join(pubDir, "assets", "team", memberFile[0]))) {
        images.push({
          loc: `${siteUrl}/assets/team/${memberFile[0]}`,
          title: memberFile[1],
        });
      }
    }
  }
  return images;
}

const sitemapXml =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
  PUBLIC_PAGES.map((p) => {
    const imgs = imagesForSitemapPage(p)
      .map(
        (img) =>
          `<image:image><image:loc>${esc(img.loc)}</image:loc><image:title>${esc(img.title)}</image:title></image:image>`,
      )
      .join("");
    return `  <url><loc>${esc(seoMod.canonicalUrlFor(p.path, siteUrl))}</loc>${p.lastmod ? `<lastmod>${esc(p.lastmod)}</lastmod>` : ""}<changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority>${imgs}</url>`;
  }).join("\n") +
  "\n</urlset>\n";
fs.writeFileSync(path.join(pubDir, "sitemap.xml"), sitemapXml, "utf8");

const feedItems = [
  ...RESOURCE_ARTICLES.map((a) => ({
    title: a.title,
    link: seoMod.canonicalUrlFor(a.path, siteUrl),
    description: a.description,
    pubDate: new Date(`${a.updatedAt}T00:00:00Z`).toUTCString(),
  })),
  ...PUBLIC_PAGES.filter((p) => !p.article && ["/", "/research", "/how-it-works", "/features"].includes(p.path)).map(
    (p) => ({
      title: p.title,
      link: seoMod.canonicalUrlFor(p.path, siteUrl),
      description: p.description,
      pubDate: new Date(`${p.lastmod || "2026-12-16"}T00:00:00Z`).toUTCString(),
    }),
  ),
];

const rssFeedXml =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
  "  <channel>\n" +
  "    <title>BlinkVaani AI — Eye-Blink Assistive Communication &amp; ML Research</title>\n" +
  `    <link>${esc(siteUrl)}/</link>\n` +
  `    <atom:link href="${esc(siteUrl)}/feed.xml" rel="self" type="application/rss+xml" />\n` +
  "    <description>Technical articles, Eye Aspect Ratio guides, and updates from the BlinkVaani AI SPPU Computer Engineering project.</description>\n" +
  "    <language>en-IN</language>\n" +
  feedItems
    .map(
      (item) =>
        `    <item><title>${esc(item.title)}</title><link>${esc(item.link)}</link><guid isPermaLink="true">${esc(item.link)}</guid><pubDate>${esc(item.pubDate)}</pubDate><description>${esc(item.description)}</description></item>`,
    )
    .join("\n") +
  "\n  </channel>\n</rss>\n";
fs.writeFileSync(path.join(pubDir, "feed.xml"), rssFeedXml, "utf8");

const llmsTxt = [
  "# BlinkVaani AI",
  "",
  "> Eye-blink to text and speech assistive communication platform built using computer vision (MediaPipe Face Landmarker in browser WebAssembly, OpenCV + 68-landmark Dlib on Windows desktop), ITU Morse decoding, and machine learning (Logistic Regression, SVM, Decision Tree, Random Forest). Academic prototype developed in the Department of Computer Engineering, Sharadchandra Pawar College of Engineering and Technology, Someshwarnagar, Baramati (Savitribai Phule Pune University, 2026–2027).",
  "",
  `- Canonical Website: ${siteUrl}/`,
  `- Sitemap: ${siteUrl}/sitemap.xml`,
  `- RSS Feed: ${siteUrl}/feed.xml`,
  "",
  "## Core Public Pages",
  ...PUBLIC_PAGES.filter((p) => !p.article).map(
    (p) => `- [${p.breadcrumbLabel || p.heading}](${seoMod.canonicalUrlFor(p.path, siteUrl)}): ${p.description}`,
  ),
  "",
  "## Technical Guides",
  ...RESOURCE_ARTICLES.map(
    (a) => `- [${a.title}](${seoMod.canonicalUrlFor(a.path, siteUrl)}): ${a.description}`,
  ),
  "",
  "## Access & Scope",
  `- Interactive Guest Studio (temporary local browser demo, no login required): ${siteUrl}/guest`,
  "- Privacy & Safety: webcam frames stay locally on the user's device; academic prototype (not a certified medical device).",
  "",
].join("\n");
fs.writeFileSync(path.join(pubDir, "llms.txt"), llmsTxt, "utf8");

if (indexNowKey && /^[A-Za-z0-9-]{8,128}$/.test(indexNowKey)) {
  fs.writeFileSync(path.join(pubDir, `${indexNowKey}.txt`), `${indexNowKey}\n`, "utf8");
}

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

${PUBLIC_PAGES.map((p) => `${p.path}\n  X-Robots-Tag: index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1\n`).join("\n")}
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

/style.css
  Cache-Control: public, max-age=86400, must-revalidate

/workspace.css
  Cache-Control: public, max-age=86400, must-revalidate

/public.css
  Cache-Control: public, max-age=86400, must-revalidate

/app.js
  Cache-Control: public, max-age=3600, must-revalidate

/og-image.png
  Cache-Control: public, max-age=86400

/sitemap.xml
  Cache-Control: public, max-age=3600

/robots.txt
  Cache-Control: public, max-age=3600

/feed.xml
  Cache-Control: public, max-age=3600

/llms.txt
  Cache-Control: public, max-age=3600
`;
fs.writeFileSync(path.join(pubDir, "_headers"), headersFile, "utf8");

// 5. Export synced SEO route manifest for FastAPI (blinkvaani/public_web.py)
const manifestOut = {
  canonical_origin: seoConfig.CANONICAL_ORIGIN,
  social_image_path: seoConfig.SOCIAL_IMAGE_PATH,
  social_image_alt: seoConfig.SOCIAL_IMAGE_ALT,
  app_script: appEntryHref,
  preload_scripts: preloadHrefs,
  workspace_css: wsCssHref,
  inline_public_css: minPublicCss,
  pages: [...PUBLIC_PAGES, ...NONINDEXED_PAGES].map((p) => ({
    ...p,
    structured_data_default: seoMod.buildStructuredData(p, seoConfig.CANONICAL_ORIGIN),
  })),
  semantic_sections: SEMANTIC_SECTIONS,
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

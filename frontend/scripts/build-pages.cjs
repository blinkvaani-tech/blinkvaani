/**
 * Prepares frontend/public for Cloudflare Pages & static edge hosting:
 * 1. Copies MediaPipe runtime WASM binaries (<25 MiB per file).
 * 2. Copies team/college image assets if placed in ../assets.
 * 3. Prerenders static SEO route HTML folders, robots.txt, sitemap.xml, and _headers.
 */
const fs = require("node:fs");
const path = require("node:path");

const frontendRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(frontendRoot, "..");
const pubDir = path.join(frontendRoot, "public");
const siteUrl = (process.env.BLINKVAANI_SITE_URL || "https://blinkvaani.in")
  .trim()
  .replace(/\/+$/, "");

const PUBLIC_PAGES = [
  {
    route: "/",
    title:
      "BlinkVaani AI – Eye Blink to Text, Voice and Morse Code Communication",
    description:
      "BlinkVaani AI is an assistive communication platform that converts intentional eye blinks into text and speech using computer vision, machine learning and Morse code.",
    heading: "Your Eyes. Your Voice.",
    summary:
      "Transform eye blinks into meaningful text and speech using computer vision, facial landmarks, calibrated timing or machine learning, and Morse code.",
    priority: "1.0",
    changefreq: "weekly",
    indexable: true,
  },
  {
    route: "/about",
    title: "About Project | BlinkVaani AI",
    description:
      "Learn about the BlinkVaani AI academic project: problem statement, motivation, assistive communication objectives, and proposed eye-blink Morse solution.",
    heading: "About BlinkVaani AI",
    summary:
      "Decoding of Morse Code from Eye Blinks Using Machine Learning enables hands-free text composition, speech synthesis, and caregiver alerts.",
    priority: "0.8",
    changefreq: "monthly",
    indexable: true,
  },
  {
    route: "/features",
    title: "Features | BlinkVaani AI",
    description:
      "Explore BlinkVaani AI capabilities: Eye-to-Text, Eye-to-Voice, ML classification, calibration profiles, word prediction, and caregiver support.",
    heading: "Features and Capabilities",
    summary:
      "Assistive communication tools across live eye-blink decoding, personal timing calibration, multilingual speech, and portal administration.",
    priority: "0.8",
    changefreq: "monthly",
    indexable: true,
  },
  {
    route: "/how-it-works",
    title: "How It Works | BlinkVaani AI",
    description:
      "Interactive pipeline architecture of BlinkVaani AI: facial landmarks, Eye Aspect Ratio calculation, blink classification, Morse decoding, and scanning.",
    heading: "How BlinkVaani Works",
    summary:
      "Four-stage processing pipeline from webcam frames to spoken output with calibration, quality gates, and predictive completion.",
    priority: "0.8",
    changefreq: "monthly",
    indexable: true,
  },
  {
    route: "/team",
    title: "Our Team | BlinkVaani AI",
    description:
      "Meet the BlinkVaani AI project team — Chavan Bhumika, Jadhav Trupti, and Bengare Bhagyashree — guided by Prof. Dhumal S.N. at SPCOET, Someshwarnagar, Baramati.",
    heading: "Meet Our Team",
    summary:
      "Final-year Computer Engineering project team at Sharadchandra Pawar College of Engineering and Technology (Savitribai Phule Pune University, 2026–2027).",
    priority: "0.8",
    changefreq: "monthly",
    indexable: true,
  },
  {
    route: "/contact",
    title: "Contact | BlinkVaani AI",
    description:
      "Contact the BlinkVaani AI academic project team and send accessibility feedback or inquiries.",
    heading: "Contact and Feedback",
    summary:
      "Reach the Computer Engineering project team at Sharadchandra Pawar College of Engineering and Technology.",
    priority: "0.6",
    changefreq: "monthly",
    indexable: true,
  },
  {
    route: "/privacy",
    title: "Privacy & Terms | BlinkVaani AI",
    description:
      "Privacy notice, local camera frame handling, guest data rules, consent policy, and academic prototype limitations for BlinkVaani AI.",
    heading: "Privacy Policy and Terms",
    summary:
      "Camera frames process locally without default video recording. Guest sessions remain temporary in the browser.",
    priority: "0.5",
    changefreq: "monthly",
    indexable: true,
  },
];

const NONINDEXED_PAGES = [
  ["/login", "Sign in | BlinkVaani AI", "Welcome back", "Sign in to access your BlinkVaani AI workspace."],
  ["/register", "Create Account | BlinkVaani AI", "Create your account", "Register a BlinkVaani AI communicator or caregiver account."],
  ["/verify-email", "Verify Email | BlinkVaani AI", "Verify email", "Verify your BlinkVaani AI email address."],
  ["/forgot-password", "Forgot Password | BlinkVaani AI", "Forgot password", "Request a password recovery code."],
  ["/reset-password", "Reset Password | BlinkVaani AI", "Reset password", "Reset your BlinkVaani AI account password."],
  ["/guest", "Guest Communication Studio | BlinkVaani AI", "Guest Communication Studio", "Try BlinkVaani AI communication tools without logging in."],
  ["/dashboard", "User Workspace | BlinkVaani AI", "Dashboard", "Sign in to access your BlinkVaani AI user workspace."],
  ["/caregiver", "Caregiver Portal | BlinkVaani AI", "Caregiver dashboard", "Sign in to access your BlinkVaani AI caregiver portal."],
  ["/admin", "Administrator Portal | BlinkVaani AI", "Admin dashboard", "Authorized administrator portal."],
].map(([route, title, heading, description]) => ({
  route,
  title,
  heading,
  description,
  summary: description,
  indexable: false,
}));

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderHtml(page) {
  const canonical = siteUrl + (page.route === "/" ? "/" : page.route);
  const robots = page.indexable ? "index, follow" : "noindex, nofollow";
  const ld = page.indexable
    ? page.route === "/"
      ? [
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "BlinkVaani AI",
            url: siteUrl + "/",
            department: {
              "@type": "CollegeOrUniversity",
              name: "Sharadchandra Pawar College of Engineering and Technology, Someshwarnagar, Baramati",
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "BlinkVaani AI",
            alternateName: "Decoding of Morse Code from Eye Blinks Using Machine Learning",
            url: siteUrl + "/",
            description: page.description,
          },
        ]
      : [
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: page.title,
            description: page.description,
            url: canonical,
            isPartOf: { "@type": "WebSite", name: "BlinkVaani AI", url: siteUrl + "/" },
          },
        ]
    : [];
  const ldScripts = ld
    .map(
      (obj) =>
        `    <script type="application/ld+json">${JSON.stringify(obj).replaceAll("<", "\\u003c")}</script>`,
    )
    .join("\n");
  const nav = PUBLIC_PAGES.map(
    (p) => `<a href="${esc(p.route)}">${esc(p.heading)}</a>`,
  ).join(" ");
  const noscript = `<noscript><header><strong>BlinkVaani AI</strong> — Your Eyes. Your Voice.</header><article><h1>${esc(page.heading)}</h1><p>${esc(page.summary)}</p><nav aria-label="Public navigation">${nav} <a href="/login">Sign in</a> <a href="/guest">Try as Guest</a></nav></article></noscript>`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="theme-color" content="#0F172A" />
    <title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.description)}" />
    <meta name="robots" content="${robots}" />
    <link rel="canonical" href="${esc(canonical)}" />
    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:site_name" content="BlinkVaani AI" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${esc(page.title)}" />
    <meta name="twitter:description" content="${esc(page.description)}" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/style.css" />
    <link rel="stylesheet" href="/workspace.css" />
    <link rel="stylesheet" href="/public.css" />
${ldScripts}
  </head>
  <body>
    <div id="root" data-initial-path="${esc(page.route)}">${noscript}</div>
    <script src="/app.js" defer></script>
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

// 3. Prerender static pages for Cloudflare Pages
for (const page of [...PUBLIC_PAGES, ...NONINDEXED_PAGES]) {
  const html = renderHtml(page);
  if (page.route === "/") {
    fs.writeFileSync(path.join(pubDir, "index.html"), html, "utf8");
  } else {
    const dir = path.join(pubDir, page.route.slice(1));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), html, "utf8");
  }
}

// 4. Write robots.txt, sitemap.xml, and Cloudflare Pages _headers
const robotsTxt = [
  "User-agent: *",
  ...PUBLIC_PAGES.map((p) => `Allow: ${p.route}`),
  ...[
    "/api/",
    "/guest",
    "/login",
    "/register",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
    "/dashboard",
    "/caregiver",
    "/admin",
  ].map((b) => `Disallow: ${b}`),
  `Sitemap: ${siteUrl}/sitemap.xml`,
].join("\n") + "\n";
fs.writeFileSync(path.join(pubDir, "robots.txt"), robotsTxt, "utf8");

const sitemapXml =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  PUBLIC_PAGES.map(
    (p) =>
      `<url><loc>${esc(siteUrl + p.route)}</loc><changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority></url>`,
  ).join("") +
  "</urlset>\n";
fs.writeFileSync(path.join(pubDir, "sitemap.xml"), sitemapXml, "utf8");

const headersFile = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(self), microphone=(), geolocation=()

/mediapipe/*
  Cache-Control: public, max-age=604800

/assets/*
  Cache-Control: public, max-age=86400
`;
fs.writeFileSync(path.join(pubDir, "_headers"), headersFile, "utf8");

console.log(
  `Cloudflare Pages assets ready: ${wasmCount} MediaPipe WASM files, ${assetCount} image assets, ${PUBLIC_PAGES.length + NONINDEXED_PAGES.length} HTML routes.`,
);

/**
 * Generates committed branded favicon assets (.png, multi-size .ico), webmanifest,
 * and 1200x630 Open Graph social card image (og-image.png) using Playwright Chromium/Edge.
 */
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const pubDir = path.resolve(__dirname, "..", "public");
const LOGO_SVG = fs.readFileSync(path.join(pubDir, "favicon.svg"), "utf8");

function buildIcoFromPngs(entries) {
  const count = entries.length;
  const headerSize = 6 + count * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Icon type
  header.writeUInt16LE(count, 4);

  let offset = headerSize;
  const chunks = [header];
  for (let i = 0; i < count; i++) {
    const { size, buffer } = entries[i];
    const base = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, base);
    header.writeUInt8(size >= 256 ? 0 : size, base + 1);
    header.writeUInt8(0, base + 2);
    header.writeUInt8(0, base + 3);
    header.writeUInt16LE(1, base + 4);
    header.writeUInt16LE(32, base + 6);
    header.writeUInt32LE(buffer.length, base + 8);
    header.writeUInt32LE(offset, base + 12);
    offset += buffer.length;
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

async function renderSvgToPng(page, svgMarkup, size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;padding:0;background:transparent;width:${size}px;height:${size}px;overflow:hidden;display:flex;align-items:center;justify-content:center;">${svgMarkup.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  return await page.screenshot({ type: "png", omitBackground: true });
}

async function main() {
  const browser = await chromium.launch({
    channel: process.env.BLINK_BROWSER || "msedge",
    headless: true,
  });
  try {
    const page = await browser.newPage();

    const icoEntries = [];
    for (const size of [16, 32, 48]) {
      const buf = await renderSvgToPng(page, LOGO_SVG, size);
      icoEntries.push({ size, buffer: buf });
      if (size === 48) {
        fs.writeFileSync(path.join(pubDir, "favicon-48x48.png"), buf);
      }
    }
    fs.writeFileSync(path.join(pubDir, "favicon.ico"), buildIcoFromPngs(icoEntries));

    for (const [name, size] of [
      ["apple-touch-icon.png", 180],
      ["android-chrome-192x192.png", 192],
      ["android-chrome-512x512.png", 512],
    ]) {
      const buf = await renderSvgToPng(page, LOGO_SVG, size);
      fs.writeFileSync(path.join(pubDir, name), buf);
    }

    // 1200x630 Open Graph Social Image
    await page.setViewportSize({ width: 1200, height: 630 });
    await page.setContent(`<!doctype html>
<html>
<head>
<style>
  * { box-sizing: border-box; font-family: Inter, "Segoe UI", system-ui, sans-serif; }
  body {
    margin: 0; width: 1200px; height: 630px; overflow: hidden;
    background: radial-gradient(circle at 12% 15%, rgba(2,132,199,0.28), transparent 45%),
                radial-gradient(circle at 88% 82%, rgba(20,184,166,0.24), transparent 48%),
                #0F172A;
    color: #F8FAFC;
    display: flex; align-items: center; justify-content: space-between;
    padding: 58px 72px;
  }
  .left { max-width: 720px; }
  .brand { display: flex; align-items: center; gap: 18px; margin-bottom: 24px; }
  .brand svg { width: 68px; height: 68px; }
  .brand-name { font-size: 32px; font-weight: 800; letter-spacing: -0.02em; }
  .tag {
    display: inline-block; padding: 8px 16px; border-radius: 999px;
    background: rgba(20, 184, 166, 0.16); border: 1px solid rgba(45, 212, 191, 0.45);
    color: #5EEAD4; font-size: 18px; font-weight: 700; margin-bottom: 18px;
  }
  h1 { margin: 0 0 18px; font-size: 64px; line-height: 1.08; letter-spacing: -0.03em; }
  .accent { color: #38BDF8; }
  p { margin: 0 0 28px; font-size: 25px; line-height: 1.45; color: #CBD5E1; }
  .url { font-size: 22px; font-weight: 700; color: #14B8A6; letter-spacing: 0.02em; }
  .card {
    width: 340px; border-radius: 24px; background: rgba(30, 41, 59, 0.92);
    border: 1px solid rgba(148, 163, 184, 0.25); padding: 28px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
  }
  .card-title { font-size: 14px; font-weight: 700; color: #5EEAD4; letter-spacing: 0.08em; margin-bottom: 16px; }
  .signal { display: grid; gap: 14px; }
  .row { background: #0F172A; border-radius: 14px; padding: 14px 16px; }
  .row small { display: block; color: #94A3B8; font-size: 13px; margin-bottom: 4px; }
  .row strong { font-size: 20px; color: #F8FAFC; }
</style>
</head>
<body>
  <div class="left">
    <div class="brand">
      ${LOGO_SVG}
      <span class="brand-name">BlinkVaani AI</span>
    </div>
    <div class="tag">AI-Powered Assistive Communication</div>
    <h1>Your Eyes. <span class="accent">Your Voice.</span></h1>
    <p>Convert intentional eye blinks into text, Morse code, and spoken speech using computer vision and machine learning.</p>
    <div class="url">www.blinkvaani.in</div>
  </div>
  <div class="card">
    <div class="card-title">MORSE → TEXT → SPEECH</div>
    <div class="signal">
      <div class="row"><small>Computer Vision</small><strong>Dlib &amp; MediaPipe EAR</strong></div>
      <div class="row"><small>Blink Decoding</small><strong>• ━ = Letter A · Word AI</strong></div>
      <div class="row"><small>Languages &amp; Access</small><strong>EN · HI · MR · Guest Mode</strong></div>
    </div>
  </div>
</body>
</html>`);
    await page.screenshot({ path: path.join(pubDir, "og-image.png"), type: "png" });

    const manifest = {
      name: "BlinkVaani AI",
      short_name: "BlinkVaani",
      description:
        "AI-powered assistive communication converting intentional eye blinks into text and speech using Morse code and machine learning.",
      start_url: "/",
      display: "standalone",
      background_color: "#F8FAFC",
      theme_color: "#0F172A",
      icons: [
        {
          src: "/android-chrome-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "/android-chrome-512x512.png",
          sizes: "512x512",
          type: "image/png",
        },
      ],
    };
    fs.writeFileSync(
      path.join(pubDir, "site.webmanifest"),
      JSON.stringify(manifest, null, 2) + "\n",
      "utf8",
    );

    console.log("Generated favicon.ico, PNG icons, site.webmanifest, and 1200x630 og-image.png");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

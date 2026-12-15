import { useEffect } from "react";
import {
  buildStructuredData,
  getSeoMetaForPageKey,
  normalizeBaseUrl,
  socialMetaTags,
} from "./seo";

function upsertMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

export function SeoHead({
  pageKey,
  pathname,
  siteUrl,
  uiLanguage,
}: {
  pageKey: string;
  pathname: string;
  siteUrl?: string;
  uiLanguage: string;
}) {
  useEffect(() => {
    const base = normalizeBaseUrl(siteUrl);
    const meta = getSeoMetaForPageKey(pageKey, pathname);
    const tags = socialMetaTags(meta, base);

    document.documentElement.lang = uiLanguage || "en";
    document.title = meta.title;
    upsertMeta("name", "description", meta.description);
    upsertMeta("name", "robots", tags.robots);
    upsertLink("canonical", tags.canonical);

    upsertMeta("property", "og:title", meta.title);
    upsertMeta("property", "og:description", meta.description);
    upsertMeta("property", "og:type", meta.ogType);
    upsertMeta("property", "og:url", tags.canonical);
    upsertMeta("property", "og:site_name", "BlinkVaani AI");
    upsertMeta("property", "og:image", tags.image);
    upsertMeta("property", "og:image:alt", tags.imageAlt);
    upsertMeta("property", "og:locale", tags.locale);

    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", meta.title);
    upsertMeta("name", "twitter:description", meta.description);
    upsertMeta("name", "twitter:image", tags.image);

    document.head
      .querySelectorAll('script[type="application/ld+json"]')
      .forEach((el) => el.remove());

    for (const block of buildStructuredData(meta, base)) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.text = JSON.stringify(block).replaceAll("<", "\\u003c");
      document.head.appendChild(script);
    }
  }, [pageKey, pathname, siteUrl, uiLanguage]);

  return null;
}

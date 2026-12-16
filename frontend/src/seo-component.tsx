import { useEffect } from "react";
import type { SeoPageConfig } from "./seo-config";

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

function upsertHreflang(hreflang: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(
    `link[rel="alternate"][hreflang="${hreflang}"]`,
  );
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "alternate");
    el.setAttribute("hreflang", hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function removeMeta(attr: "name" | "property", key: string) {
  document.head.querySelectorAll(`meta[${attr}="${key}"]`).forEach((el) => el.remove());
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
    const initialPath = document
      .getElementById("root")
      ?.getAttribute("data-initial-path");
    const normPath = pathname.replace(/\/+$/, "") || "/";
    if (
      !siteUrl &&
      initialPath === normPath &&
      document.head.querySelector('link[rel="canonical"]') &&
      document.head.querySelector('script[type="application/ld+json"]')
    ) {
      document.documentElement.lang = uiLanguage || "en";
      return;
    }

    let cancelled = false;
    void import("./seo").then(
      ({
        buildStructuredData,
        getSeoMetaForPageKey,
        normalizeBaseUrl,
        socialMetaTags,
      }) => {
        if (cancelled) return;
        const base = normalizeBaseUrl(siteUrl);
        const meta: SeoPageConfig = getSeoMetaForPageKey(pageKey, pathname);
        const tags = socialMetaTags(meta, base);

        document.documentElement.lang = uiLanguage || "en";
        document.title = meta.title;
        upsertMeta("name", "description", meta.description);
        upsertMeta("name", "author", "BlinkVaani AI Project Team");
        upsertMeta("name", "robots", tags.robots);
        upsertLink("canonical", tags.canonical);

        if (meta.indexable) {
          upsertHreflang("en-IN", tags.canonical);
          upsertHreflang("en", tags.canonical);
          upsertHreflang("x-default", tags.canonical);
        } else {
          document.head
            .querySelectorAll('link[rel="alternate"][hreflang]')
            .forEach((el) => el.remove());
        }

        upsertMeta("property", "og:title", meta.title);
        upsertMeta("property", "og:description", meta.description);
        upsertMeta("property", "og:type", meta.ogType);
        upsertMeta("property", "og:url", tags.canonical);
        upsertMeta("property", "og:site_name", "BlinkVaani AI");
        upsertMeta("property", "og:image", tags.image);
        upsertMeta("property", "og:image:alt", tags.imageAlt);
        upsertMeta("property", "og:image:type", "image/png");
        upsertMeta("property", "og:image:width", "1200");
        upsertMeta("property", "og:image:height", "630");
        upsertMeta("property", "og:locale", tags.locale);

        if (meta.article) {
          upsertMeta(
            "property",
            "article:published_time",
            meta.article.publishedAt,
          );
          upsertMeta(
            "property",
            "article:modified_time",
            meta.article.updatedAt,
          );
          upsertMeta("property", "article:section", meta.article.kicker);
        } else {
          removeMeta("property", "article:published_time");
          removeMeta("property", "article:modified_time");
          removeMeta("property", "article:section");
        }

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
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pageKey, pathname, siteUrl, uiLanguage]);

  return null;
}

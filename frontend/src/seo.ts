import {
  ALL_SEO_PAGES,
  CANONICAL_ORIGIN,
  FAQ_ITEMS,
  PUBLIC_SEO_PAGES,
  RESOURCE_ARTICLES,
  SOCIAL_IMAGE_ALT,
  SOCIAL_IMAGE_PATH,
  SeoPageConfig,
} from "./seo-config";
import { ACADEMIC_INFO, PROJECT_GUIDE, TEAM_MEMBERS } from "./team-config";

export function normalizeBaseUrl(raw?: string): string {
  const clean = (raw || CANONICAL_ORIGIN).trim().replace(/\/+$/, "");
  if (clean.startsWith("http://") || clean.startsWith("https://")) return clean;
  return CANONICAL_ORIGIN;
}

export function canonicalUrlFor(path: string, baseUrl = CANONICAL_ORIGIN): string {
  const cleanBase = normalizeBaseUrl(baseUrl);
  return cleanBase + (path === "/" ? "/" : path);
}

export function getSeoMetaByPath(pathname: string): SeoPageConfig | undefined {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return ALL_SEO_PAGES.find((item) => item.path === normalized);
}

export function getSeoMetaForPageKey(
  pageKey: string,
  pathname = "/",
): SeoPageConfig {
  const byPath = getSeoMetaByPath(pathname);
  if (byPath && byPath.pageKey === pageKey) return byPath;

  const byKey = ALL_SEO_PAGES.find((item) => item.pageKey === pageKey);
  if (byKey) return byKey;

  if (pageKey.startsWith("Resource:")) {
    const slug = pageKey.slice("Resource:".length);
    const articleMatch = RESOURCE_ARTICLES.find((a) => a.slug === slug);
    if (articleMatch) {
      return getSeoMetaByPath(articleMatch.path) || PUBLIC_SEO_PAGES[0];
    }
  }

  return {
    path: pathname === "/guest" ? "/guest" : "/dashboard",
    pageKey,
    title: `${pageKey} | BlinkVaani AI`,
    description:
      "BlinkVaani AI workspace for eye-blink communication, caregiver coordination, and machine learning administration.",
    heading: pageKey,
    summary: "BlinkVaani AI assistive communication workspace.",
    indexable: false,
    changefreq: "monthly",
    priority: "0.1",
    schemaType: "WebPage",
    ogType: "website",
    primaryKeyword: pageKey,
  };
}

export function buildStructuredData(
  meta: SeoPageConfig,
  baseUrl = CANONICAL_ORIGIN,
): Array<Record<string, unknown>> {
  if (!meta.indexable) return [];
  const cleanBase = normalizeBaseUrl(baseUrl);
  const pageUrl = canonicalUrlFor(meta.path, cleanBase);
  const logoUrl = `${cleanBase}/android-chrome-512x512.png`;
  const ogImageUrl = `${cleanBase}${SOCIAL_IMAGE_PATH}`;

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: ACADEMIC_INFO.applicationName,
    alternateName: ACADEMIC_INFO.academicTitle,
    url: `${cleanBase}/`,
    description: PUBLIC_SEO_PAGES[0].description,
    inLanguage: ["en", "hi", "mr"],
  };

  if (meta.path === "/") {
    return [
      websiteSchema,
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: ACADEMIC_INFO.applicationName,
        url: `${cleanBase}/`,
        logo: logoUrl,
        department: {
          "@type": "CollegeOrUniversity",
          name: `${ACADEMIC_INFO.college}, ${ACADEMIC_INFO.collegeLocation}`,
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: ACADEMIC_INFO.applicationName,
        applicationCategory: "AccessibilityApplication",
        operatingSystem: "Web Browser, Windows 11",
        url: `${cleanBase}/`,
        image: ogImageUrl,
        description: meta.description,
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
        },
        creator: TEAM_MEMBERS.map((member) => ({
          "@type": "Person",
          name: member.name,
        })),
      },
    ];
  }

  const breadcrumbs: Array<Record<string, unknown>> = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: `${cleanBase}/`,
    },
  ];
  if (meta.article) {
    breadcrumbs.push({
      "@type": "ListItem",
      position: 2,
      name: "Resources",
      item: `${cleanBase}/resources`,
    });
    breadcrumbs.push({
      "@type": "ListItem",
      position: 3,
      name: meta.breadcrumbLabel || meta.heading,
      item: pageUrl,
    });
  } else {
    breadcrumbs.push({
      "@type": "ListItem",
      position: 2,
      name: meta.breadcrumbLabel || meta.heading,
      item: pageUrl,
    });
  }

  const graph: Array<Record<string, unknown>> = [
    {
      "@context": "https://schema.org",
      "@type": meta.schemaType === "Article" ? "WebPage" : meta.schemaType,
      name: meta.title,
      description: meta.description,
      url: pageUrl,
      isPartOf: {
        "@type": "WebSite",
        name: ACADEMIC_INFO.applicationName,
        url: `${cleanBase}/`,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbs,
    },
  ];

  if (meta.path === "/team") {
    graph.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "BlinkVaani AI Project Team",
      itemListElement: [
        ...TEAM_MEMBERS.map((m, idx) => ({
          "@type": "Person",
          position: idx + 1,
          name: m.name,
          jobTitle: m.role,
          affiliation: {
            "@type": "CollegeOrUniversity",
            name: ACADEMIC_INFO.college,
          },
        })),
        {
          "@type": "Person",
          position: TEAM_MEMBERS.length + 1,
          name: PROJECT_GUIDE.name,
          jobTitle: PROJECT_GUIDE.designation,
          affiliation: {
            "@type": "CollegeOrUniversity",
            name: PROJECT_GUIDE.college,
          },
        },
      ],
    });
  }

  if (meta.path === "/faq") {
    graph.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    });
  }

  if (meta.article) {
    graph.push({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: meta.article.title,
      description: meta.article.description,
      datePublished: meta.article.publishedAt,
      dateModified: meta.article.updatedAt,
      mainEntityOfPage: pageUrl,
      image: ogImageUrl,
      author: {
        "@type": "Organization",
        name: meta.article.author,
        url: `${cleanBase}/team`,
      },
      publisher: {
        "@type": "Organization",
        name: ACADEMIC_INFO.applicationName,
        logo: {
          "@type": "ImageObject",
          url: logoUrl,
        },
      },
    });
  }

  return graph;
}

export function buildNotFoundPageConfig(baseUrl = CANONICAL_ORIGIN): {
  title: string;
  description: string;
  heading: string;
  canonical: string;
} {
  return {
    title: "Page Not Found (404) | BlinkVaani AI",
    description:
      "The requested BlinkVaani AI page could not be found. Return to the homepage, try Guest Mode, or explore assistive guides.",
    heading: "Page not found",
    canonical: canonicalUrlFor("/", baseUrl),
  };
}

export function socialMetaTags(meta: SeoPageConfig, baseUrl = CANONICAL_ORIGIN) {
  const canonical = canonicalUrlFor(meta.path, baseUrl);
  const image = `${normalizeBaseUrl(baseUrl)}${SOCIAL_IMAGE_PATH}`;
  return {
    canonical,
    robots: meta.indexable ? "index, follow" : "noindex, nofollow",
    image,
    imageAlt: SOCIAL_IMAGE_ALT,
    locale: "en_IN",
  };
}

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
        sameAs: [ACADEMIC_INFO.repositoryUrl],
        address: {
          "@type": "PostalAddress",
          addressLocality: "Someshwarnagar, Baramati",
          addressRegion: "Maharashtra",
          addressCountry: "IN",
        },
        department: {
          "@type": "CollegeOrUniversity",
          name: `${ACADEMIC_INFO.college}, ${ACADEMIC_INFO.collegeLocation}`,
        },
        member: TEAM_MEMBERS.map((member) => ({
          "@type": "Person",
          name: member.name,
        })),
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "Academic & Accessibility Inquiries",
          url: `${cleanBase}/contact`,
          availableLanguage: ["English", "Hindi", "Marathi"],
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
        screenshot: ogImageUrl,
        description: meta.description,
        isAccessibleForFree: true,
        inLanguage: ["en", "hi", "mr"],
        softwareHelp: {
          "@type": "WebPage",
          url: `${cleanBase}/faq`,
        },
        featureList: [
          "Intentional eye-blink to ITU Morse code decoding",
          "Browser-local MediaPipe Face Landmarker webcam processing",
          "Multilingual Text-to-Speech in English, Hindi, and Marathi",
          "4-stage personalized eye-blink calibration",
          "Row-column scanning virtual keyboard and quick phrases",
          "Consented caregiver messaging and assistance alerts",
        ],
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
        },
        creator: TEAM_MEMBERS.map((member) => ({
          "@type": "Person",
          name: member.name,
          affiliation: {
            "@type": "CollegeOrUniversity",
            name: ACADEMIC_INFO.college,
          },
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
      inLanguage: "en",
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: ["h1", ".pub-lead"],
      },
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

  if (meta.path === "/features") {
    graph.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "BlinkVaani AI Assistive Communication Features",
      itemListElement: [
        "Eye-to-Text Morse Decoding",
        "Multilingual Speech Output (English, Hindi, Marathi)",
        "4-Stage Personal Blink Calibration",
        "Row-Column Scanning Virtual Keyboard",
        "Consented Caregiver Alerting",
        "Guest Demo Studio Without Account",
      ].map((name, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name,
      })),
    });
  }

  if (meta.path === "/how-it-works") {
    graph.push({
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: "How to Communicate Using Eye Blinks with BlinkVaani AI",
      description: meta.description,
      step: [
        {
          "@type": "HowToStep",
          position: 1,
          name: "Capture Webcam Landmarks Locally",
          text: "Browser MediaPipe Face Landmarker or desktop Dlib detects six eye-contour vertices around each eye.",
        },
        {
          "@type": "HowToStep",
          position: 2,
          name: "Measure Eye Aspect Ratio & Quality",
          text: "Compute bilateral EAR while gating poor lighting, multi-face distractions, or asymmetric angles.",
        },
        {
          "@type": "HowToStep",
          position: 3,
          name: "Classify Intentional Blinks Into Morse Code",
          text: "Ignore quick natural reflex blinks and convert short and long intentional holds into ITU Morse dots and dashes.",
        },
        {
          "@type": "HowToStep",
          position: 4,
          name: "Generate Text, Speech & Alerts",
          text: "Commit letters on calibrated pauses, use predictive suggestions, speak aloud, or notify a linked caregiver.",
        },
      ],
    });
  }

  if (meta.path === "/research") {
    graph.push({
      "@context": "https://schema.org",
      "@type": "ScholarlyArticle",
      headline: ACADEMIC_INFO.academicTitle,
      description: meta.description,
      url: pageUrl,
      inLanguage: "en",
      keywords: [
        "Eye Aspect Ratio",
        "Eye blink classification",
        "Morse code assistive communication",
        "Machine learning",
        "MediaPipe",
        "Dlib",
      ],
      author: TEAM_MEMBERS.map((m) => ({
        "@type": "Person",
        name: m.name,
        affiliation: {
          "@type": "CollegeOrUniversity",
          name: ACADEMIC_INFO.college,
        },
      })),
      publisher: {
        "@type": "Organization",
        name: ACADEMIC_INFO.applicationName,
        url: `${cleanBase}/`,
      },
    });
  }

  if (meta.path === "/resources") {
    graph.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "BlinkVaani AI Technical Guides & Resources",
      itemListElement: RESOURCE_ARTICLES.map((art, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: canonicalUrlFor(art.path, cleanBase),
        name: art.title,
      })),
    });
  }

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
    const wordCount = meta.article.sections?.length
      ? [
          meta.article.summary,
          ...meta.article.sections.flatMap((s) => [s.heading, ...s.paragraphs]),
        ]
          .join(" ")
          .trim()
          .split(/\s+/).length
      : meta.article.wordCount;
    graph.push({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: meta.article.title,
      description: meta.article.description,
      articleSection: meta.article.kicker,
      keywords: meta.article.primaryKeyword,
      wordCount,
      inLanguage: "en",
      datePublished: meta.article.publishedAt,
      dateModified: meta.article.updatedAt,
      mainEntityOfPage: pageUrl,
      image: ogImageUrl,
      isPartOf: {
        "@type": "CollectionPage",
        url: `${cleanBase}/resources`,
      },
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

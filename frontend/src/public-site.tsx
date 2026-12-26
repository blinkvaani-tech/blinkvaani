import React, { lazy, Suspense, useState } from "react";
import { HASHED_TEAM_ASSETS } from "./generated-assets";
import {
  ACADEMIC_INFO,
  PROJECT_GUIDE,
  TEAM_MEMBERS,
  TeamMember,
} from "./team-config";
import { FAQ_ITEMS, RESOURCE_ARTICLES } from "./seo-config";
import { Portal, Prefs, TeamAssetMap, go, speak } from "./shared";
import { UILanguage } from "./ui-language";
import { localCopy } from "./localized";

let loadedSubpage: React.ComponentType<PublicProps> | null = null;
let subpagePromise: Promise<{
  default: React.ComponentType<PublicProps>;
}> | null = null;

export function preloadPublicSubpage() {
  if (!subpagePromise) {
    subpagePromise = import("./public-subpages").then((m) => {
      loadedSubpage = m.PublicSubpage;
      return { default: m.PublicSubpage };
    });
  }
  return subpagePromise;
}

const PublicSubpage = lazy(preloadPublicSubpage);

export const PUBLIC_NAV_ITEMS: Array<{
  page: string;
  path: string;
  label: string;
}> = [
  { page: "Home", path: "/", label: "Home" },
  { page: "About", path: "/about", label: "About" },
  { page: "Features", path: "/features", label: "Features" },
  { page: "How it works", path: "/how-it-works", label: "How it works" },
  { page: "Research", path: "/research", label: "Research" },
  { page: "Resources", path: "/resources", label: "Resources" },
  { page: "Team", path: "/team", label: "Team" },
  { page: "Contact", path: "/contact", label: "Contact" },
];

export type PublicProps = {
  page: string;
  portal: Portal | null;
  prefs: Prefs;
  morse: Record<string, string>;
  teamAssets: TeamAssetMap;
  enabledLanguages: string[];
  savePrefs: (p: Prefs) => Promise<boolean>;
  notice: (s: string) => void;
  onPublicCta?: (
    event: "cta_lets_start" | "cta_try_guest" | "cta_register",
    path: string,
  ) => void;
};

export function navClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  targetPage: string,
  guestRoute = false,
) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    return;
  }
  e.preventDefault();
  go(targetPage, guestRoute);
}

export function BrandLogoMark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0F172A" />
      <path
        d="M10 32 Q32 10 54 32 Q32 54 10 32 Z"
        fill="none"
        stroke="#14B8A6"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="9.5" fill="#0284C7" />
      <circle cx="32" cy="32" r="4" fill="#F8FAFC" />
    </svg>
  );
}

function Portrait({
  src,
  srcSet,
  sizes,
  legacySrc,
  alt,
  initials,
  available,
  className = "pub-portrait",
  fallbackClass = "pub-avatar-placeholder",
  width = 96,
  height = 96,
}: {
  src: string;
  srcSet?: string;
  sizes?: string;
  legacySrc?: string;
  alt: string;
  initials: string;
  available?: boolean;
  className?: string;
  fallbackClass?: string;
  width?: number;
  height?: number;
}) {
  const [stage, setStage] = useState<"primary" | "legacy" | "broken">("primary");
  if (!available || stage === "broken") {
    return (
      <div className={fallbackClass} role="img" aria-label={alt}>
        <span aria-hidden="true">{initials}</span>
      </div>
    );
  }
  const activeSrc = stage === "legacy" && legacySrc ? legacySrc : src;
  const activeSrcSet = stage === "primary" ? srcSet : undefined;
  return (
    <img
      src={activeSrc}
      srcSet={activeSrcSet}
      sizes={activeSrcSet ? sizes : undefined}
      alt={alt}
      width={width}
      height={height}
      className={className}
      loading="eager"
      decoding="async"
      onError={() => {
        if (stage === "primary" && legacySrc) setStage("legacy");
        else setStage("broken");
      }}
    />
  );
}

function dashboardForRole(portal: Portal | null) {
  if (!portal) return "Sign in";
  if (portal.me.role === "admin") return "Admin dashboard";
  if (portal.me.role === "caregiver") return "Caregiver dashboard";
  return "Dashboard";
}

function themeLabel(prefs: Prefs): "Light" | "Dark" | "High Contrast" {
  if (prefs.contrast) return "High Contrast";
  if (prefs.dark) return "Dark";
  return "Light";
}

export function PublicNavbar({
  page,
  portal,
  prefs,
  savePrefs,
}: Pick<PublicProps, "page" | "portal" | "prefs" | "savePrefs">) {
  const language = React.useContext(UILanguage);
  const t = (s: string) => localCopy(s, language);
  const [open, setOpen] = useState(false);

  const currentTheme = themeLabel(prefs);
  function cycleTheme() {
    if (!prefs.dark && !prefs.contrast) {
      void savePrefs({ ...prefs, dark: true, contrast: false });
    } else if (prefs.dark) {
      void savePrefs({ ...prefs, dark: false, contrast: true });
    } else {
      void savePrefs({ ...prefs, dark: false, contrast: false });
    }
  }

  return (
    <header className="pub-header">
      <div className="pub-nav-inner">
        <a
          href="/"
          className="pub-logo"
          onClick={(e) => {
            setOpen(false);
            navClick(e, "Home");
          }}
        >
          <BrandLogoMark />
          <span>BlinkVaani</span>
          <em>AI</em>
        </a>

        <button
          type="button"
          className="pub-menu-btn"
          aria-expanded={open}
          aria-controls="public-primary-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>

        <nav
          id="public-primary-nav"
          aria-label="Primary"
          className={"pub-links" + (open ? " open" : "")}
        >
          {PUBLIC_NAV_ITEMS.map((item) => (
            <a
              key={item.path}
              href={item.path}
              aria-current={page === item.page ? "page" : undefined}
              onClick={(e) => {
                setOpen(false);
                navClick(e, item.page);
              }}
            >
              {t(item.label)}
            </a>
          ))}
        </nav>

        <div className="pub-nav-actions">
          <button
            type="button"
            className="pub-theme-btn"
            onClick={cycleTheme}
            aria-label={`Switch theme mode, currently ${currentTheme}`}
            title="Cycle Light, Dark, and High Contrast appearance"
          >
            <span aria-hidden="true">
              {currentTheme === "Light"
                ? "☀"
                : currentTheme === "Dark"
                  ? "☾"
                  : "◐"}
            </span>
            <span>{currentTheme}</span>
          </button>
          {portal ? (
            <a
              href={"/#" + encodeURIComponent(dashboardForRole(portal))}
              className="pub-btn-primary"
              onClick={(e) => navClick(e, dashboardForRole(portal))}
            >
              {dashboardForRole(portal)}
            </a>
          ) : (
            <>
              <a
                href="/login"
                className="pub-btn-outline"
                onClick={(e) => navClick(e, "Sign in")}
              >
                Login
              </a>
              <a
                href="/register"
                className="pub-btn-primary"
                onClick={(e) => navClick(e, "Register")}
              >
                Register
              </a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="pub-footer">
      <div className="pub-footer-inner">
        <div>
          <strong>{ACADEMIC_INFO.applicationName}</strong>
          <p>{ACADEMIC_INFO.academicTitle}</p>
          <p className="pub-hero-note">
            {ACADEMIC_INFO.college}, {ACADEMIC_INFO.collegeLocation} ·{" "}
            {ACADEMIC_INFO.university} · Academic Year{" "}
            {ACADEMIC_INFO.academicYear}
          </p>
          <p className="pub-hero-note">
            Academic assistive prototype · Official canonical site:{" "}
            <a href="https://blinkvaani.in/">blinkvaani.in</a>
          </p>
        </div>

        <div className="pub-footer-links">
          <strong>Explore</strong>
          {[
            ["Home", "/"],
            ["About", "/about"],
            ["Features", "/features"],
            ["How it works", "/how-it-works"],
            ["Research", "/research"],
            ["Team", "/team"],
          ].map(([target, path]) => (
            <a
              key={path}
              href={path}
              onClick={(e) => navClick(e, target)}
            >
              {target}
            </a>
          ))}
        </div>

        <div className="pub-footer-links">
          <strong>Resources &amp; FAQ</strong>
          {[
            ["Resources", "/resources", "All Guides & Articles"],
            ["FAQ", "/faq", "Frequently Asked Questions"],
            [
              "Resource:how-eye-blink-communication-works",
              "/resources/how-eye-blink-communication-works",
              "How Eye-Blink Works",
            ],
            [
              "Resource:eye-aspect-ratio-explained",
              "/resources/eye-aspect-ratio-explained",
              "Eye Aspect Ratio (EAR)",
            ],
            [
              "Resource:mediapipe-vs-dlib-eye-tracking",
              "/resources/mediapipe-vs-dlib-eye-tracking",
              "MediaPipe vs Dlib",
            ],
          ].map(([target, path, text]) => (
            <a key={path} href={path} onClick={(e) => navClick(e, target)}>
              {text}
            </a>
          ))}
        </div>

        <div className="pub-footer-links">
          <strong>Connect &amp; Access</strong>
          {[
            ["Contact", "/contact"],
            ["Privacy & Terms", "/privacy"],
            ["Try as Guest", "/guest"],
            ["Login", "/login"],
            ["Register", "/register"],
          ].map(([label, path]) => (
            <a
              key={path}
              href={path}
              onClick={(e) =>
                navClick(
                  e,
                  label === "Try as Guest"
                    ? "Live demo"
                    : label === "Privacy & Terms"
                      ? "Privacy"
                      : label === "Login"
                        ? "Sign in"
                        : label,
                  path === "/guest",
                )
              }
            >
              {label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}

export function Breadcrumbs({
  current,
  parent,
}: {
  current: string;
  parent?: { label: string; path: string; pageKey: string };
}) {
  return (
    <nav className="pub-breadcrumb" aria-label="Breadcrumb">
      <ol>
        <li>
          <a href="/" onClick={(e) => navClick(e, "Home")}>
            Home
          </a>
        </li>
        {parent && (
          <li>
            <a href={parent.path} onClick={(e) => navClick(e, parent.pageKey)}>
              {parent.label}
            </a>
          </li>
        )}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}

function HomeMorseDemo({
  morse,
  prefs,
  notice,
}: {
  morse: Record<string, string>;
  prefs: Prefs;
  notice: (s: string) => void;
}) {
  const [seq, setSeq] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState(
    "Click Dot or Dash (or pick a quick letter cue) to try decoding.",
  );

  function addSymbol(sym: "." | "-") {
    if (seq.length >= 6) {
      setStatus("Commit or clear the current sequence first.");
      return;
    }
    setSeq((s) => s + sym);
    setStatus(sym === "." ? "Added short blink (dot)" : "Added long blink (dash)");
  }

  function commitLetter() {
    if (!seq) return;
    const match = Object.keys(morse).find((key) => morse[key] === seq);
    if (match) {
      setText((old) => old + match);
      setStatus(`Decoded "${seq}" -> ${match}`);
    } else {
      setStatus(`No Morse character matches "${seq}". Try again.`);
    }
    setSeq("");
  }

  function speakText() {
    try {
      speak(text, prefs.language || "en-US", prefs, notice);
      setStatus("Speaking message using local browser voice.");
    } catch (e) {
      setStatus((e as Error).message);
    }
  }

  return (
    <div className="pub-demo-box">
      <div className="row">
        <div>
          <h3>Interactive Blink Morse Playground</h3>
          <p className="pub-hero-note">
            Try entering 4 dots (<code>....</code> = H) and 2 dots (<code>..</code> = I),
            or tap a shortcut cue below.
          </p>
        </div>
        <button
          type="button"
          className="pub-btn-outline"
          onClick={() => {
            setSeq("");
            setText("HI");
            setStatus('Loaded sample decoded message "HI".');
          }}
        >
          Load Sample "HI"
        </button>
      </div>

      <div className="pub-badge-row" style={{ marginBottom: 12 }}>
        {[
          ["H", "...."],
          ["I", ".."],
          ["E", "."],
          ["T", "-"],
          ["A", ".-"],
          ["O", "---"],
        ].map(([letter, pattern]) => (
          <button
            key={letter}
            type="button"
            className="chip-btn"
            onClick={() => {
              setSeq(pattern);
              setStatus(`Loaded Morse for "${letter}" (${pattern}) — press Commit letter.`);
            }}
          >
            {letter}: {pattern.replaceAll(".", "•").replaceAll("-", "━")}
          </button>
        ))}
      </div>

      <div className="pub-morse-readout" aria-live="polite">
        {seq ? seq.replaceAll(".", "•").replaceAll("-", "━") : "· · ·"}
      </div>

      <label>
        Decoded output
        <input
          type="text"
          readOnly
          value={text}
          placeholder="Your decoded letters appear here"
        />
      </label>

      <div className="pub-cta-row" style={{ marginTop: 14 }}>
        <button
          type="button"
          className="pub-btn-primary"
          onClick={() => addSymbol(".")}
        >
          • Dot (Short blink)
        </button>
        <button
          type="button"
          className="pub-btn-primary"
          onClick={() => addSymbol("-")}
        >
          ━ Dash (Long blink)
        </button>
        <button
          type="button"
          className="pub-btn-secondary"
          onClick={commitLetter}
        >
          Commit letter
        </button>
        <button
          type="button"
          className="pub-btn-secondary"
          onClick={() => setText((t) => t + " ")}
        >
          Space
        </button>
        <button
          type="button"
          className="pub-btn-secondary"
          onClick={speakText}
          disabled={!text.trim()}
        >
          Speak
        </button>
        <button
          type="button"
          className="pub-btn-outline"
          onClick={() => {
            setSeq("");
            setText("");
            setStatus("Cleared demo message.");
          }}
        >
          Clear
        </button>
      </div>
      <p className="pub-hero-note" role="status">
        {status}
      </p>
    </div>
  );
}

function DashboardPreviews({ portal }: { portal: Portal | null }) {
  const [tab, setTab] = useState<"user" | "caregiver" | "admin">("user");
  const views = {
    user: {
      title: "User Workspace (16 Pages)",
      summary:
        "Personal communication hub with live EAR waveform, 4-step calibration, predictive word bar, hands-free scanning keyboard, quick phrases in English/Hindi/Marathi, practice scoring, private history exports, and caregiver invitations.",
      highlights: [
        "Saved personal timing calibration profiles",
        "Private message history & CSV / Excel / JSON export",
        "Practice accuracy & speed feedback",
        "Granular caregiver sharing & consent controls",
      ],
    },
    caregiver: {
      title: "Caregiver Portal (6 Pages)",
      summary:
        "Focused inbox for connected caregivers to accept user links, read explicitly shared messages, and acknowledge help alerts with timestamps—isolated from private drafts and user camera feeds.",
      highlights: [
        "Accepted communicator connections overview",
        "Shared message inbox without private draft access",
        "1-click acknowledgment for assistance requests",
        "Printable authorized shared activity timeline",
      ],
    },
    admin: {
      title: "Administrator Portal (15 Pages · 7 Modules)",
      summary:
        "Operations portal overseeing account verification, caregiver policies, authorized dataset validation, multi-algorithm classifier training, confusion-matrix inspection, model activation/rollback, system analytics, audit logs, and verified SQLite backups.",
      highlights: [
        "Account lifecycle, verification & session revocation",
        "Participant-grouped ML training & rules rollback",
        "JSON, CSV, Excel & Print/PDF management reports",
        "Audit log review, maintenance mode & DB restore",
      ],
    },
  };
  const active = views[tab];
  return (
    <div className="pub-card">
      <div className="pub-tabs" role="tablist" aria-label="Workspace previews">
        {(
          [
            ["user", "User Workspace"],
            ["caregiver", "Caregiver Portal"],
            ["admin", "Administrator Portal"],
          ] as const
        ).map(([key, name]) => (
          <button
            key={key}
            type="button"
            role="tab"
            className="pub-tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
          >
            {name}
          </button>
        ))}
      </div>
      <h3>{active.title}</h3>
      <p>{active.summary}</p>
      <div className="pub-grid-2" style={{ marginTop: 14 }}>
        {active.highlights.map((item) => (
          <div className="pub-card" key={item} style={{ padding: 14 }}>
            <strong>✓ {item}</strong>
          </div>
        ))}
      </div>
      <div className="pub-cta-row" style={{ marginTop: 18 }}>
        <a
          href={portal ? "/#" + encodeURIComponent(dashboardForRole(portal)) : "/login"}
          className="pub-btn-primary"
          onClick={(e) =>
            navClick(e, portal ? dashboardForRole(portal) : "Sign in")
          }
        >
          {portal ? "Open My Workspace →" : "Sign in to Access Workspace →"}
        </a>
        <a
          href="/guest"
          className="pub-btn-secondary"
          onClick={(e) => navClick(e, "Live demo", true)}
        >
          Open Guest Studio
        </a>
      </div>
    </div>
  );
}

export function TeamMemberCard({
  member,
  available,
}: {
  member: TeamMember;
  available?: boolean;
}) {
  const optimized = HASHED_TEAM_ASSETS[member.assetKey];
  return (
    <article className="pub-card team-card">
      <Portrait
        src={optimized?.src || member.photo}
        srcSet={optimized?.srcSet}
        sizes={optimized?.sizes}
        legacySrc={optimized ? member.photo : member.legacyPhoto}
        width={96}
        height={96}
        alt={`${member.name} — ${member.department}, ${ACADEMIC_INFO.applicationName}`}
        initials={member.initials}
        available={available}
      />
      <span className="pub-kicker" style={{ marginBottom: 8 }}>
        {member.role}
      </span>
      <h3>{member.name}</h3>
      <p className="pub-hero-note" style={{ marginTop: 0 }}>
        {member.department} · Batch {member.academicYear}
      </p>
      {member.bio ? (
        <p style={{ marginTop: 8 }}>{member.bio}</p>
      ) : (
        <p className="pub-hero-note" style={{ marginTop: 8 }}>
          {ACADEMIC_INFO.college}, {ACADEMIC_INFO.collegeLocation}
        </p>
      )}
      {member.responsibilities && member.responsibilities.length > 0 && (
        <ul>
          {member.responsibilities.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {member.skills && member.skills.length > 0 && (
        <div className="pub-badge-row">
          {member.skills.map((s) => (
            <span className="pub-chip" key={s}>
              {s}
            </span>
          ))}
        </div>
      )}
      {(member.email || member.phone || member.linkedin || member.github) && (
        <div className="team-contact">
          {member.email && (
            <div className="team-contact-row">
              <span className="team-contact-label">Email</span>
              <a href={`mailto:${member.email}`}>{member.email}</a>
            </div>
          )}
          {member.phone && (
            <div className="team-contact-row">
              <span className="team-contact-label">Mobile</span>
              <a href={`tel:${member.phone}`}>{member.phone}</a>
            </div>
          )}
          {(member.linkedin || member.github) && (
            <div className="pub-cta-row" style={{ marginTop: 8 }}>
              {member.linkedin && (
                <a href={member.linkedin} rel="noreferrer" target="_blank">
                  LinkedIn
                </a>
              )}
              {member.github && (
                <a href={member.github} rel="noreferrer" target="_blank">
                  GitHub
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function GuideDetailsCard({ teamAssets }: { teamAssets: TeamAssetMap }) {
  return (
    <article className="pub-card pub-institute-card" style={{ marginTop: 22 }}>
      <div className="pub-college-banner">
        <Portrait
          src={PROJECT_GUIDE.photo}
          legacySrc={PROJECT_GUIDE.legacyPhoto}
          alt={`${PROJECT_GUIDE.name} — ${PROJECT_GUIDE.designation}, ${PROJECT_GUIDE.college}`}
          initials={PROJECT_GUIDE.initials}
          available={teamAssets.guide}
        />
        <div className="pub-banner-meta">
          <span className="pub-kicker">Project Guide &amp; Mentor</span>
          <h3>{PROJECT_GUIDE.name}</h3>
          <p className="pub-banner-role">
            {PROJECT_GUIDE.designation} · {PROJECT_GUIDE.department}
          </p>
          <p className="pub-hero-note" style={{ margin: 0 }}>
            {PROJECT_GUIDE.college} · {PROJECT_GUIDE.university}
          </p>
          {PROJECT_GUIDE.bio && (
            <p className="pub-banner-bio">{PROJECT_GUIDE.bio}</p>
          )}
        </div>
      </div>
    </article>
  );
}

export function AcademicDetailsCard({ teamAssets }: { teamAssets: TeamAssetMap }) {
  return (
    <article className="pub-card pub-institute-card" style={{ marginTop: 20 }}>
      <div className="pub-college-banner">
        <Portrait
          src={ACADEMIC_INFO.collegeLogo}
          alt={`${ACADEMIC_INFO.college} logo`}
          initials="SPCOET"
          available={teamAssets.collegeLogo}
          className="pub-college-logo"
          fallbackClass="pub-college-logo pub-avatar-placeholder"
          width={82}
          height={82}
        />
        <div className="pub-banner-meta">
          <span className="pub-kicker">Institute &amp; Academic Details</span>
          <h3>{ACADEMIC_INFO.college}</h3>
          <p className="pub-banner-role">
            {ACADEMIC_INFO.collegeLocation} · Affiliated to{" "}
            {ACADEMIC_INFO.university}
          </p>
        </div>
      </div>

      <div className="academic-grid academic-grid-institute">
        <div className="academic-item academic-item-wide">
          <small>Project Title</small>
          <strong>{ACADEMIC_INFO.academicTitle}</strong>
        </div>
        <div className="academic-item">
          <small>Program &amp; Department</small>
          <strong>{ACADEMIC_INFO.degreeProgram}</strong>
        </div>
        <div className="academic-item">
          <small>University</small>
          <strong>{ACADEMIC_INFO.university}</strong>
        </div>
        <div className="academic-item">
          <small>Academic Year</small>
          <strong>{ACADEMIC_INFO.academicYear}</strong>
        </div>
      </div>
    </article>
  );
}

export function GuestAccessCard() {
  return (
    <article
      className="pub-card"
      style={{ marginTop: 20, borderColor: "var(--bv-brand)" }}
    >
      <div className="row">
        <div style={{ maxWidth: 680 }}>
          <span className="pub-kicker">Guest Access Details</span>
          <h3>Try BlinkVaani Without Registration</h3>
          <p>
            Visitors, faculty reviewers, and first-time users can explore the
            communication studio, eye calibration, Morse practice, quick phrases,
            and Text-to-Speech directly in Guest Mode with no email or password
            required. All guest drafts and calibration stay temporary in the
            browser until cleared or voluntarily saved upon creating an account.
          </p>
        </div>
        <div className="pub-cta-row">
          <a
            href="/guest"
            className="pub-btn-primary"
            onClick={(e) => navClick(e, "Live demo", true)}
          >
            Try as Guest →
          </a>
          <a
            href="/login"
            className="pub-btn-secondary"
            onClick={(e) => navClick(e, "Sign in")}
          >
            Sign in
          </a>
        </div>
      </div>
    </article>
  );
}

export function PublicPageView(publicProps: PublicProps) {
  const { page, portal, prefs, morse, teamAssets, notice, onPublicCta } =
    publicProps;
  const letsStartTarget = portal ? dashboardForRole(portal) : "Sign in";
  const letsStartHref = portal
    ? "/#" + encodeURIComponent(letsStartTarget)
    : "/login";

  if (page === "Home") {
    return (
      <>
        {/* Hero Section */}
        <section className="pub-hero" aria-labelledby="hero-heading">
          <div>
            <span className="pub-kicker">
              <span className="pulse-dot" aria-hidden="true">
                ●
              </span>{" "}
              BlinkVaani AI · Your Eyes. Your Voice.
            </span>
            <h1 id="hero-heading">
              AI-Powered{" "}
              <span className="pub-hero-accent">Eye-Blink Communication</span>
            </h1>
            <p className="pub-hero-sub">
              BlinkVaani AI converts intentional eye blinks into text and speech
              using computer vision, machine learning and Morse code, helping
              people explore alternative ways to communicate.
            </p>
            <div className="pub-cta-row">
              <a
                href={letsStartHref}
                className="pub-btn-primary"
                onClick={(e) => {
                  onPublicCta?.("cta_lets_start", "/");
                  navClick(e, letsStartTarget);
                }}
              >
                {portal ? "Go to Dashboard →" : "Let's Start →"}
              </a>
              <a
                href="/guest"
                className="pub-btn-secondary"
                onClick={(e) => {
                  onPublicCta?.("cta_try_guest", "/");
                  navClick(e, "Live demo", true);
                }}
              >
                Try as Guest
              </a>
            </div>
            <p className="pub-hero-note">
              Your Eyes. Your Voice. · Academic assistive communication prototype — no account required to try Guest Mode.
            </p>

            <div className="pub-stat-strip">
              <div className="pub-stat-pill">
                <strong>68 Landmarks</strong>
                <span>Dlib + MediaPipe Vision</span>
              </div>
              <div className="pub-stat-pill">
                <strong>3 Languages</strong>
                <span>EN · HI · MR Voices</span>
              </div>
              <div className="pub-stat-pill">
                <strong>On-Device Privacy</strong>
                <span>Zero Video Recording</span>
              </div>
            </div>
          </div>

          <div className="pub-hero-visual">
            <svg
              viewBox="0 0 360 235"
              role="img"
              aria-label="Illustration showing eye blink waveform translated into Morse signals and voice synthesis"
            >
              <rect x="8" y="8" width="344" height="219" rx="14" fill="#1E293B" />
              <circle cx="28" cy="30" r="5" fill="#14B8A6" className="pulse-dot" />
              <text x="42" y="34" fill="#CBD5E1" fontSize="11.5" fontWeight="700">
                REAL-TIME BLINK → MORSE → SPEECH
              </text>
              <path
                d="M24 88 L72 88 L88 134 L104 88 L150 88 L168 134 L212 134 L228 88 L280 88 L334 88"
                fill="none"
                stroke="#14B8A6"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text x="74" y="152" fill="#94A3B8" fontSize="10.5" fontWeight="600">
                SHORT
              </text>
              <text x="168" y="152" fill="#94A3B8" fontSize="10.5" fontWeight="600">
                LONG
              </text>
              <rect x="24" y="164" width="144" height="46" rx="10" fill="#0F172A" />
              <text x="40" y="193" fill="#38BDF8" fontSize="22" fontWeight="700">
                • ━ = A
              </text>
              <rect x="182" y="164" width="154" height="46" rx="10" fill="#0369A1" />
              <text x="200" y="192" fill="#FFFFFF" fontSize="14" fontWeight="700">
                Speak: "Assist"
              </text>
            </svg>
          </div>
        </section>

        {/* Key Capabilities */}
        <section className="pub-section" aria-labelledby="features-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Core Strengths</span>
            <h2 id="features-heading">Communication without barriers</h2>
            <p className="pub-lead">
              {ACADEMIC_INFO.academicTitle} ({ACADEMIC_INFO.academicYear}).
            </p>
          </div>
          <div className="pub-grid-4">
            {[
              [
                "◉",
                "Eye-to-Text",
                "Decode Morse letters, digits, and punctuation with adaptive prediction and a hands-free scanning keyboard.",
              ],
              [
                "♬",
                "Eye-to-Voice",
                "Speak composed phrases aloud locally in English, Hindi, or Marathi with quick-board shortcuts.",
              ],
              [
                "❖",
                "Machine Learning",
                "Separate relaxed involuntary blinks from deliberate inputs using personal calibration or ML models.",
              ],
              [
                "◇",
                "Caregiver Support",
                "Share chosen messages and send assistance requests with acknowledgment tracking to accepted caregivers.",
              ],
            ].map(([icon, title, desc]) => (
              <article className="pub-card" key={title}>
                <div className="feature-icon" aria-hidden="true">
                  {icon}
                </div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Problem vs Proposed Solution */}
        <section className="pub-section" aria-labelledby="about-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Why BlinkVaani AI</span>
            <h2 id="about-heading">Built around real assistive challenges</h2>
          </div>
          <div className="pub-grid-2">
            <article className="pub-card">
              <span className="pub-kicker">The Challenge</span>
              <h3>Overcoming involuntary blink noise</h3>
              <p>
                People with motor or speech impairments often retain reliable
                voluntary eyelid control, yet standard blink detectors trigger false
                characters during natural blinking, and hardware eye-trackers
                remain costly.
              </p>
            </article>
            <article className="pub-card">
              <span className="pub-kicker">The Solution</span>
              <h3>Calibrated vision + Morse intelligence</h3>
              <p>
                BlinkVaani tracks 68 Dlib facial landmarks on an ordinary webcam,
                validates framing and eye symmetry, learns each person's blink pace,
                and turns confirmed signals into text, speech, and caregiver alerts.
              </p>
            </article>
          </div>
        </section>

        {/* 4-Step Visual Flow */}
        <section className="pub-section" aria-labelledby="steps-heading">
          <div className="row">
            <div className="pub-section-head" style={{ marginBottom: 14 }}>
              <span className="pub-kicker">Workflow</span>
              <h2 id="steps-heading">How BlinkVaani works</h2>
            </div>
            <a
              href="/how-it-works"
              className="pub-btn-outline"
              onClick={(e) => navClick(e, "How it works")}
            >
              Inspect Interactive Pipeline →
            </a>
          </div>
          <div className="pub-grid-4">
            {[
              [
                "Blink",
                "Short intentional blink adds a dot (•); long closure adds a dash (━); hold toggles scan.",
              ],
              [
                "Detect",
                "Local OpenCV + Dlib tracks 68 facial points and bilateral Eye Aspect Ratio cleanly.",
              ],
              [
                "Decode",
                "Trained classifier or hysteresis thresholds translate intervals into Morse characters.",
              ],
              [
                "Speak",
                "Predictive words complete sentences, speak locally, save history, or alert caregivers.",
              ],
            ].map(([title, desc], idx) => (
              <article className="pub-card" key={title}>
                <div className="pub-step-num">0{idx + 1}</div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive Morse Demo */}
        <section className="pub-section" aria-labelledby="demo-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Interactive Demo</span>
            <h2 id="demo-heading">Try Morse decoding right now</h2>
          </div>
          <HomeMorseDemo morse={morse} prefs={prefs} notice={notice} />
        </section>

        {/* Workspace Previews */}
        <section className="pub-section" aria-labelledby="previews-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Application Architecture</span>
            <h2 id="previews-heading">Three specialized role workspaces</h2>
          </div>
          <DashboardPreviews portal={portal} />
        </section>

        {/* Team + Guide + Academic Overview */}
        <section className="pub-section" aria-labelledby="team-heading">
          <div className="row">
            <div className="pub-section-head" style={{ marginBottom: 16 }}>
              <span className="pub-kicker">Project Contributors</span>
              <h2 id="team-heading">Meet Our Team</h2>
            </div>
            <a
              href="/team"
              className="pub-btn-outline"
              onClick={(e) => navClick(e, "Team")}
            >
              View Full Team &amp; Academic Details →
            </a>
          </div>
          <div className="pub-grid-2">
            {TEAM_MEMBERS.map((member) => (
              <TeamMemberCard
                key={member.id}
                member={member}
                available={teamAssets[member.assetKey] ?? member.hasPhoto}
              />
            ))}
          </div>
          <GuideDetailsCard teamAssets={teamAssets} />
          <AcademicDetailsCard teamAssets={teamAssets} />
        </section>

        {/* Practical Use Cases & ML Research Contribution */}
        <section className="pub-section" aria-labelledby="research-home-heading">
          <div className="row">
            <div className="pub-section-head" style={{ marginBottom: 14 }}>
              <span className="pub-kicker">Technology &amp; Research</span>
              <h2 id="research-home-heading">Machine learning &amp; real-world assistive use cases</h2>
            </div>
            <a
              href="/research"
              className="pub-btn-outline"
              onClick={(e) => navClick(e, "Research")}
            >
              Read ML Methodology →
            </a>
          </div>
          <div className="pub-grid-2">
            <article className="pub-card">
              <h3>Hybrid Computer Vision Stack</h3>
              <p>
                Built with Python, FastAPI, OpenCV, Dlib, MediaPipe WebAssembly,
                React 19, scikit-learn, and Neon PostgreSQL. Desktop deployments
                process localhost frames using Dlib's 68-landmark detector, while
                online visitors use browser-local MediaPipe Face Landmarker.
              </p>
              <a href="/features" onClick={(e) => navClick(e, "Features")}>
                Explore all capabilities →
              </a>
            </article>
            <article className="pub-card">
              <h3>Participant-Separated ML Validation</h3>
              <p>
                Compares Logistic Regression, SVM, Decision Tree, Random Forest,
                and Gradient Boosting across 11 EAR and velocity features using
                participant-grouped evaluation and rules-based confidence fallback.
              </p>
              <a href="/research" onClick={(e) => navClick(e, "Research")}>
                Inspect research methodology →
              </a>
            </article>
          </div>
        </section>

        {/* Educational Guides */}
        <section className="pub-section" aria-labelledby="guides-home-heading">
          <div className="row">
            <div className="pub-section-head" style={{ marginBottom: 14 }}>
              <span className="pub-kicker">Guides &amp; Documentation</span>
              <h2 id="guides-home-heading">Learn eye-blink Morse communication</h2>
            </div>
            <a
              href="/resources"
              className="pub-btn-outline"
              onClick={(e) => navClick(e, "Resources")}
            >
              View All Guides →
            </a>
          </div>
          <div className="pub-grid-3">
            {RESOURCE_ARTICLES.slice(0, 3).map((article) => (
              <article className="pub-card" key={article.slug}>
                <span className="pub-kicker">{article.kicker}</span>
                <h3>{article.title}</h3>
                <p>{article.summary}</p>
                <a
                  href={article.path}
                  onClick={(e) => navClick(e, article.pageKey)}
                >
                  Read guide ({article.readMinutes} min) →
                </a>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="pub-section pub-faq" aria-labelledby="faq-heading">
          <div className="row">
            <div className="pub-section-head" style={{ marginBottom: 14 }}>
              <span className="pub-kicker">FAQ</span>
              <h2 id="faq-heading">Frequently asked questions</h2>
            </div>
            <a
              href="/faq"
              className="pub-btn-outline"
              onClick={(e) => navClick(e, "FAQ")}
            >
              View All Questions →
            </a>
          </div>
          {FAQ_ITEMS.slice(0, 3).map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </section>

        {/* Final CTA */}
        <section className="pub-card" aria-labelledby="final-cta-heading">
          <h2 id="final-cta-heading">Ready to explore BlinkVaani AI?</h2>
          <p>
            Start in Guest Mode immediately, or sign in to unlock saved personal
            calibration, communication history, and caregiver alerts.
          </p>
          <div className="pub-cta-row">
            <a
              href={letsStartHref}
              className="pub-btn-primary"
              onClick={(e) => {
                onPublicCta?.("cta_lets_start", "/");
                navClick(e, letsStartTarget);
              }}
            >
              {portal ? "Open Dashboard →" : "Let's Start →"}
            </a>
            <a
              href="/guest"
              className="pub-btn-secondary"
              onClick={(e) => {
                onPublicCta?.("cta_try_guest", "/");
                navClick(e, "Live demo", true);
              }}
            >
              Try as Guest
            </a>
          </div>
        </section>
      </>
    );
  }

  if (loadedSubpage) {
    const SyncSubpage = loadedSubpage;
    return <SyncSubpage key={page} {...publicProps} />;
  }

  return (
    <Suspense
      fallback={
        <section className="pub-card" aria-busy="true">
          <p>Loading section…</p>
        </section>
      }
    >
      <PublicSubpage key={page} {...publicProps} />
    </Suspense>
  );
}

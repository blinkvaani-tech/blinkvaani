import React, { FormEvent, useState } from "react";
import {
  ACADEMIC_INFO,
  PROJECT_GUIDE,
  TEAM_MEMBERS,
  TeamMember,
} from "./team-config";
import {
  api,
  Portal,
  Prefs,
  TeamAssetMap,
  go,
  speak,
} from "./shared";
import { UILanguage } from "./ui-language";
import { localCopy } from "./localized";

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
  { page: "Team", path: "/team", label: "Team" },
  { page: "Contact", path: "/contact", label: "Contact" },
];

type PublicProps = {
  page: string;
  portal: Portal | null;
  prefs: Prefs;
  morse: Record<string, string>;
  teamAssets: TeamAssetMap;
  enabledLanguages: string[];
  savePrefs: (p: Prefs) => Promise<boolean>;
  notice: (s: string) => void;
};

function navClick(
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
  alt,
  initials,
  available,
  className = "pub-portrait",
  fallbackClass = "pub-avatar-placeholder",
}: {
  src: string;
  alt: string;
  initials: string;
  available?: boolean;
  className?: string;
  fallbackClass?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (!available || broken) {
    return (
      <div className={fallbackClass} role="img" aria-label={alt}>
        <span aria-hidden="true">{initials}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setBroken(true)}
    />
  );
}

function dashboardForRole(portal: Portal | null) {
  if (!portal) return "Sign in";
  if (portal.me.role === "admin") return "Admin dashboard";
  if (portal.me.role === "caregiver") return "Caregiver dashboard";
  return "Dashboard";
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
            className="pub-btn-outline"
            aria-pressed={!!prefs.dark}
            onClick={() => savePrefs({ ...prefs, dark: !prefs.dark })}
            title="Toggle light or dark theme"
          >
            {prefs.dark ? "Light" : "Dark"}
          </button>
          <button
            type="button"
            className="pub-btn-outline"
            aria-pressed={!!prefs.contrast}
            onClick={() => savePrefs({ ...prefs, contrast: !prefs.contrast })}
            title="Toggle high contrast"
          >
            Contrast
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

export function PublicFooter({
  onSelectPage,
}: {
  onSelectPage?: (page: string) => void;
}) {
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
            Academic assistive prototype · For emergencies, use your established
            emergency contact.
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
          ].map(([target, path]) => (
            <a
              key={path}
              href={path}
              onClick={(e) =>
                onSelectPage ? navClick(e, target) : navClick(e, target)
              }
            >
              {target}
            </a>
          ))}
        </div>

        <div className="pub-footer-links">
          <strong>Connect & Legal</strong>
          {[
            ["Team", "/team"],
            ["Contact", "/contact"],
            ["Privacy & Terms", "/privacy"],
            ["Try as Guest", "/guest"],
            ["Login", "/login"],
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

function Breadcrumbs({ current }: { current: string }) {
  return (
    <nav className="pub-breadcrumb" aria-label="Breadcrumb">
      <ol>
        <li>
          <a href="/" onClick={(e) => navClick(e, "Home")}>
            Home
          </a>
        </li>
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
    "Click Dot or Dash to simulate short and long blinks.",
  );

  function addSymbol(sym: "." | "-") {
    if (seq.length >= 6) {
      setStatus("Commit or clear the current symbol sequence first.");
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
          <h3>Try Blink Morse Decoding Without a Camera</h3>
          <p className="pub-hero-note">
            Example: 4 dots (<code>....</code>) = H, then 2 dots (<code>..</code>) = I.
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
          Sample "HI"
        </button>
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

      <div className="pub-cta-row" style={{ marginTop: 12 }}>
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
        "Personal communication hub with live EAR trace, calibration profiles, predictive word bar, hands-free scanning virtual keyboard, quick phrases in English/Hindi/Marathi, practice analytics, private history exports, and caregiver invitations.",
      highlights: [
        "Saved personal timing calibration",
        "Private message history & CSV/Excel/JSON export",
        "Practice accuracy & phrase speed tracking",
        "Explicit caregiver sharing & consent controls",
      ],
    },
    caregiver: {
      title: "Caregiver Portal (6 Pages)",
      summary:
        "Dedicated portal for connected caregivers to accept invitations, read explicitly shared messages, and acknowledge assistance requests with timestamps—isolated from private drafts and user camera streams.",
      highlights: [
        "Accepted communicator connections overview",
        "Shared inbox (no access to private drafts)",
        "Assistance request inbox with 1-click acknowledge",
        "Printable authorized activity log",
      ],
    },
    admin: {
      title: "Administrator Portal (15 Pages · 7 Modules)",
      summary:
        "System management console overseeing accounts, caregiver policies, ML dataset validation, multi-algorithm model training, confusion-matrix evaluation, model activation/rollback, opted-in field trial analytics, multi-format reports, security logs, and verified SQLite backups.",
      highlights: [
        "Account verification, suspension & session revocation",
        "Participant-grouped ML training & rollback",
        "JSON, CSV, Excel & Print/PDF reports",
        "Audit logs, system maintenance & restore scheduling",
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
      <div className="pub-cta-row" style={{ marginTop: 16 }}>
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

function TeamMemberCard({
  member,
  available,
}: {
  member: TeamMember;
  available?: boolean;
}) {
  return (
    <article className="pub-card">
      <Portrait
        src={member.photo}
        alt={`Portrait of ${member.name}`}
        initials={member.initials}
        available={available}
      />
      <h3>{member.name}</h3>
      <p>
        <strong>{member.role}</strong>
      </p>
      <p className="pub-hero-note">
        {member.department} · {member.academicYear}
      </p>
      {member.bio ? (
        <p style={{ marginTop: 10 }}>{member.bio}</p>
      ) : (
        <p className="pub-hero-note" style={{ marginTop: 10 }}>
          Department of Computer Engineering contributor (BlinkVaani AI).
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
      {(member.linkedin || member.github || member.email) && (
        <div className="pub-cta-row" style={{ marginTop: 12 }}>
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
          {member.email && <a href={`mailto:${member.email}`}>Email</a>}
        </div>
      )}
    </article>
  );
}

function TeamAndGuideGrid({ teamAssets }: { teamAssets: TeamAssetMap }) {
  return (
    <>
      <div className="pub-grid-3">
        {TEAM_MEMBERS.map((member) => (
          <TeamMemberCard
            key={member.id}
            member={member}
            available={teamAssets[member.assetKey]}
          />
        ))}
      </div>

      <article className="pub-card" style={{ marginTop: 22 }}>
        <div className="pub-college-banner">
          <Portrait
            src={PROJECT_GUIDE.photo}
            alt={`Portrait of ${PROJECT_GUIDE.name}`}
            initials={PROJECT_GUIDE.initials}
            available={teamAssets.guide}
          />
          <div>
            <span className="pub-kicker">Project Guide</span>
            <h3 style={{ margin: "4px 0" }}>{PROJECT_GUIDE.name}</h3>
            <p style={{ margin: "2px 0" }}>{PROJECT_GUIDE.department}</p>
            <p className="pub-hero-note" style={{ margin: 0 }}>
              {PROJECT_GUIDE.college}
            </p>
            {PROJECT_GUIDE.bio && (
              <p style={{ marginTop: 8 }}>{PROJECT_GUIDE.bio}</p>
            )}
          </div>
        </div>
      </article>
    </>
  );
}

function CollegeCard({ teamAssets }: { teamAssets: TeamAssetMap }) {
  return (
    <div className="pub-card pub-college-banner">
      <Portrait
        src={ACADEMIC_INFO.collegeLogo}
        alt={`${ACADEMIC_INFO.college} logo`}
        initials="SPCOET"
        available={teamAssets.collegeLogo}
        className="pub-college-logo"
        fallbackClass="pub-college-logo pub-avatar-placeholder"
      />
      <div>
        <span className="pub-kicker">Academic Institution</span>
        <h3>{ACADEMIC_INFO.college}</h3>
        <p style={{ margin: "2px 0" }}>
          {ACADEMIC_INFO.collegeLocation} · Affiliated to{" "}
          {ACADEMIC_INFO.university}
        </p>
        <p className="pub-hero-note" style={{ margin: 0 }}>
          {ACADEMIC_INFO.department} · Academic Year{" "}
          {ACADEMIC_INFO.academicYear}
        </p>
      </div>
    </div>
  );
}

const FEATURE_MATRIX = [
  ["Live communication", "Yes", "Yes"],
  ["Webcam detection (local desktop companion)", "Yes", "Yes"],
  ["Eye calibration profiles", "Temporary (browser)", "Saved to account"],
  ["Morse code decoding", "Yes", "Yes"],
  ["Text-to-Speech", "Yes", "Yes"],
  ["AI word prediction & completions", "Yes", "Yes"],
  ["Hands-free virtual keyboard", "Yes", "Yes"],
  ["Quick messages", "Yes", "Yes + Custom synced"],
  ["Morse code learning & practice", "Yes", "Yes + Progress log"],
  ["Download current message", "Yes", "Yes"],
  ["Server communication history", "No", "Yes"],
  ["Personal dashboard analytics", "No", "Yes"],
  ["Personalized preferences & phrases", "Temporary (browser)", "Saved to account"],
  ["Caregiver connections & assistance requests", "No", "Yes"],
  ["Saved research trials & consent", "No", "Yes"],
  ["Full account data export & deletion", "No", "Yes"],
];

export function PublicPageView({
  page,
  portal,
  prefs,
  morse,
  teamAssets,
  notice,
}: PublicProps) {
  const language = React.useContext(UILanguage);
  const t = (s: string) => localCopy(s, language);
  const [feedback, setFeedback] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactName, setContactName] = useState("");
  const [sent, setSent] = useState(false);

  const letsStartTarget = portal ? dashboardForRole(portal) : "Sign in";
  const letsStartHref = portal
    ? "/#" + encodeURIComponent(letsStartTarget)
    : "/login";

  async function submitContact(e: FormEvent) {
    e.preventDefault();
    const header = [contactName.trim(), contactEmail.trim()]
      .filter(Boolean)
      .join(" · ");
    const body = header ? `[${header}]\n${feedback.trim()}` : feedback.trim();
    try {
      await api("contact", { text: body });
      setFeedback("");
      setSent(true);
      notice("Feedback received by the project administrator.");
    } catch (err) {
      notice((err as Error).message);
    }
  }

  if (page === "Home") {
    return (
      <>
        {/* 1-3: Hero + CTA Buttons */}
        <section className="pub-hero" aria-labelledby="hero-heading">
          <div>
            <span className="pub-kicker">AI-Powered Assistive Communication</span>
            <h1 id="hero-heading">{ACADEMIC_INFO.tagline}</h1>
            <p className="pub-hero-sub">
              Transform eye blinks into meaningful text and speech using machine
              learning and Morse code.
            </p>
            <div className="pub-cta-row">
              <a
                href={letsStartHref}
                className="pub-btn-primary"
                onClick={(e) => navClick(e, letsStartTarget)}
              >
                {portal ? "Go to Dashboard →" : "Let's Start →"}
              </a>
              <a
                href="/guest"
                className="pub-btn-secondary"
                onClick={(e) => navClick(e, "Live demo", true)}
              >
                Try as Guest
              </a>
            </div>
            <p className="pub-hero-note">
              No account required to try the communication demo.
            </p>
          </div>

          <div className="pub-hero-visual">
            <svg
              viewBox="0 0 360 220"
              role="img"
              aria-label="Illustration showing eye aspect ratio waveform decoded into Morse dots and dashes and voice output"
            >
              <rect x="8" y="8" width="344" height="204" rx="14" fill="#1E293B" />
              <text x="24" y="34" fill="#94A3B8" fontSize="12" fontWeight="700">
                LOCAL EAR SIGNAL → MORSE → SPEECH
              </text>
              <path
                d="M24 85 L68 85 L84 128 L98 85 L145 85 L162 128 L202 128 L216 85 L270 85"
                fill="none"
                stroke="#14B8A6"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="24" y="148" width="144" height="44" rx="8" fill="#0F172A" />
              <text x="38" y="176" fill="#38BDF8" fontSize="22" fontWeight="700">
                • ━ = A
              </text>
              <rect x="184" y="148" width="152" height="44" rx="8" fill="#0369A1" />
              <text x="200" y="175" fill="#FFFFFF" fontSize="14" fontWeight="700">
                "Please assist"
              </text>
            </svg>
          </div>
        </section>

        {/* 4-7: About, Problem, Motivation & Objectives, Proposed Solution */}
        <section className="pub-section" aria-labelledby="about-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">About the Project</span>
            <h2 id="about-heading">Communication without barriers</h2>
            <p className="pub-lead">
              {ACADEMIC_INFO.academicTitle} ({ACADEMIC_INFO.academicYear}).
            </p>
          </div>
          <div className="pub-grid-2">
            <article className="pub-card">
              <h3>About BlinkVaani AI</h3>
              <p>
                BlinkVaani AI gives individuals with severe speech or motor
                impairments a reliable way to compose sentences, trigger quick
                phrases, and alert caregivers using deliberate eyelid closures
                captured on an ordinary webcam.
              </p>
            </article>
            <article className="pub-card">
              <h3>Problem Statement</h3>
              <p>
                Many people with neuromuscular conditions retain voluntary eye
                movement while finding keyboards or speech inaccessible.
                Threshold-only blink switches often confuse natural blinking with
                deliberate signals, causing unintended characters.
              </p>
            </article>
            <article className="pub-card">
              <h3>Motivation & Objectives</h3>
              <p>
                Our objective is to build an affordable, privacy-first assistive
                system without proprietary eye-tracking hardware: calibrate timing
                to each user, classify deliberate blinks reliably, support local
                voice synthesis in English, Hindi, and Marathi, and share alerts
                with consented caregivers.
              </p>
            </article>
            <article className="pub-card">
              <h3>Proposed Solution</h3>
              <p>
                Using 68 facial landmarks from Dlib and the Eye Aspect Ratio (EAR),
                BlinkVaani converts short blinks into dots (•), long blinks into
                dashes (━), and sustained holds into hands-free mode switching,
                supported by machine learning classification and word prediction.
              </p>
            </article>
          </div>
        </section>

        {/* 8: Key Features */}
        <section className="pub-section" aria-labelledby="features-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Key Capabilities</span>
            <h2 id="features-heading">Designed for everyday assistive use</h2>
          </div>
          <div className="pub-grid-4">
            <article className="pub-card">
              <div className="pub-step-num">01</div>
              <h3>Eye-to-Text</h3>
              <p>
                Decode International Morse characters (letters, digits, punctuation)
                with word prediction and a scanning virtual keyboard.
              </p>
            </article>
            <article className="pub-card">
              <div className="pub-step-num">02</div>
              <h3>Eye-to-Voice</h3>
              <p>
                Speak confirmed text aloud using local voices with adjustable rate,
                volume, and quick phrases in English, Hindi, and Marathi.
              </p>
            </article>
            <article className="pub-card">
              <div className="pub-step-num">03</div>
              <h3>Machine Learning</h3>
              <p>
                Distinguish natural blinks from intentional short and long blinks
                with 11 geometric and velocity features and confidence gating.
              </p>
            </article>
            <article className="pub-card">
              <div className="pub-step-num">04</div>
              <h3>Caregiver Support</h3>
              <p>
                Send shared messages or assistance requests only to accepted
                caregivers and track confirmation when requests are acknowledged.
              </p>
            </article>
          </div>
        </section>

        {/* 9: How the System Works */}
        <section className="pub-section" aria-labelledby="steps-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Workflow</span>
            <h2 id="steps-heading">How BlinkVaani works</h2>
          </div>
          <div className="pub-grid-4">
            {[
              ["Blink", "Calibrated short closure = dot (•). Long closure = dash (━). Hold closes to scan."],
              ["Detect", "Local webcam tracks 68 Dlib facial landmarks and bilateral Eye Aspect Ratio (EAR)."],
              ["Decode", "Trained ML classifier or calibrated hysteresis engine converts signals to Morse letters."],
              ["Speak", "Predictive composition speaks text aloud, saves history, or notifies a caregiver."],
            ].map(([title, desc], idx) => (
              <article className="pub-card" key={title}>
                <div className="pub-step-num">{idx + 1}</div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 10: Interactive Morse Code Demonstration */}
        <section className="pub-section" aria-labelledby="demo-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Interactive Demo</span>
            <h2 id="demo-heading">Experience Morse input right here</h2>
          </div>
          <HomeMorseDemo morse={morse} prefs={prefs} notice={notice} />
        </section>

        {/* 11-13: Tech Stack, ML Methodology, System Architecture */}
        <section className="pub-section" aria-labelledby="tech-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Engineering & AI</span>
            <h2 id="tech-heading">Technology stack, ML & architecture</h2>
          </div>
          <div className="pub-grid-3">
            <article className="pub-card">
              <h3>Technology Stack</h3>
              <p>
                Full-stack local-first architecture engineered for low latency and
                privacy.
              </p>
              <div className="pub-badge-row">
                {[
                  "Python 3.13",
                  "FastAPI",
                  "WebSockets",
                  "React 19",
                  "TypeScript",
                  "OpenCV",
                  "Dlib 68-Landmarks",
                  "scikit-learn",
                  "SQLite / PostgreSQL",
                ].map((tech) => (
                  <span className="pub-chip" key={tech}>
                    {tech}
                  </span>
                ))}
              </div>
            </article>
            <article className="pub-card">
              <h3>Machine Learning Methodology</h3>
              <p>
                Evaluates Logistic Regression, SVM, Decision Tree, Random Forest,
                Gradient Boosting, and optional XGBoost against personal timing rules
                using participant-grouped splits (<code>GroupShuffleSplit</code> &amp;{" "}
                <code>GroupKFold</code>) with a 0.70 confidence acceptance threshold.
              </p>
            </article>
            <article className="pub-card">
              <h3>Privacy-First Architecture</h3>
              <p>
                Webcam streams process only on your local laptop over loopback
                WebSockets without video storage. Production hosting isolates user,
                caregiver, and admin permissions cleanly behind Argon2id authentication.
              </p>
            </article>
          </div>
        </section>

        {/* 14: Application Dashboard Previews */}
        <section className="pub-section" aria-labelledby="previews-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Platform Views</span>
            <h2 id="previews-heading">Three dedicated role workspaces</h2>
          </div>
          <DashboardPreviews portal={portal} />
        </section>

        {/* 15-16: Real-World Use Cases & Research Contribution */}
        <section className="pub-section" aria-labelledby="use-cases-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Impact & Research</span>
            <h2 id="use-cases-heading">
              Real-world applications & research contribution
            </h2>
          </div>
          <div className="pub-grid-2">
            <article className="pub-card">
              <h3>Real-World Use Cases</h3>
              <ul>
                <li>Hands-free bedside communication for non-verbal individuals.</li>
                <li>Independent daily requests without continuous attendant presence.</li>
                <li>Structured speech and Morse rehabilitation practice.</li>
                <li>Controlled research evaluation in assistive computer vision.</li>
              </ul>
            </article>
            <article className="pub-card">
              <h3>Research Contribution</h3>
              <p>
                Combines guided 4-stage personal calibration, multi-feature ML
                classification vs rule baselines on unseen participants, and a
                consent-gated Field Trial runner measuring Character Error Rate (CER),
                Word Error Rate (WER), WPM/CPM speed, and idle false activations.
              </p>
              <a href="/research" onClick={(e) => navClick(e, "Research")}>
                Explore Research & Methodology →
              </a>
            </article>
          </div>
        </section>

        {/* 17-19: Team Profiles, Guide & College */}
        <section className="pub-section" aria-labelledby="team-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">Our Team</span>
            <h2 id="team-heading">Meet Our Team</h2>
            <p className="pub-lead">
              Developed by Computer Engineering students under faculty mentorship.
            </p>
          </div>
          <TeamAndGuideGrid teamAssets={teamAssets} />
          <div style={{ marginTop: 18 }}>
            <CollegeCard teamAssets={teamAssets} />
          </div>
        </section>

        {/* 20: FAQ */}
        <section className="pub-section pub-faq" aria-labelledby="faq-heading">
          <div className="pub-section-head">
            <span className="pub-kicker">FAQ</span>
            <h2 id="faq-heading">Frequently asked questions</h2>
          </div>
          <details>
            <summary>Can I try BlinkVaani without creating an account?</summary>
            <p>
              Yes. Click Try as Guest to open the communication studio immediately
              without registration, email, or password. Guest data stays temporary in
              your browser.
            </p>
          </details>
          <details>
            <summary>Are camera images uploaded or saved on the server?</summary>
            <p>
              No. Live camera detection runs strictly locally on your computer without
              recording video files by default. Only explicit actions like saving a
              message or consented research exports are stored.
            </p>
          </details>
          <details>
            <summary>How does webcam detection work on blinkvaani.in vs Windows?</summary>
            <p>
              On a hosted website, server-side camera access is disabled for privacy
              and security, while manual Morse, virtual keyboard, prediction, and
              speech work directly in the browser. For live Dlib 68-landmark eye
              tracking with your own webcam, run the local Windows launcher
              (<code>start_project.bat</code>) at <code>http://127.0.0.1:8765</code>.
            </p>
          </details>
          <details>
            <summary>Does BlinkVaani support regional languages?</summary>
            <p>
              Yes. Interface navigation, accessibility prompts, and quick communication
              phrases support English (<code>en-US</code>), Hindi (<code>hi-IN</code>), and Marathi
              (<code>mr-IN</code>), alongside installed browser/Windows speech voices.
            </p>
          </details>
        </section>

        {/* 21: Final CTA */}
        <section className="pub-card" aria-labelledby="final-cta-heading">
          <h2 id="final-cta-heading">
            Start communicating with BlinkVaani AI today
          </h2>
          <p>
            Choose Guest Mode for instant exploration, or sign in to save personal
            calibration, private history, research trials, and caregiver
            connections.
          </p>
          <div className="pub-cta-row">
            <a
              href={letsStartHref}
              className="pub-btn-primary"
              onClick={(e) => navClick(e, letsStartTarget)}
            >
              {portal ? "Open Dashboard →" : "Let's Start →"}
            </a>
            <a
              href="/guest"
              className="pub-btn-secondary"
              onClick={(e) => navClick(e, "Live demo", true)}
            >
              Try as Guest
            </a>
          </div>
        </section>
      </>
    );
  }

  if (page === "About") {
    return (
      <>
        <Breadcrumbs current="About Project" />
        <header className="pub-page-head">
          <span className="pub-kicker">About Project</span>
          <h1>{ACADEMIC_INFO.academicTitle}</h1>
          <p className="pub-lead">
            Final-year Computer Engineering project at {ACADEMIC_INFO.college},{" "}
            {ACADEMIC_INFO.collegeLocation} ({ACADEMIC_INFO.university},{" "}
            {ACADEMIC_INFO.academicYear}).
          </p>
        </header>
        <div className="pub-grid-2">
          <article className="pub-card">
            <h2>Problem Statement</h2>
            <p>
              Conventional assistive keyboards require sustained finger or head
              motion. Simple blink counters suffer high false-positive rates because
              natural human blinking occurs every few seconds during normal visual
              focus.
            </p>
          </article>
          <article className="pub-card">
            <h2>Motivation</h2>
            <p>
              Specialized infrared eye-gaze hardware is expensive and often limits
              mobility. Using a regular laptop camera paired with computer vision and
              machine learning makes assistive communication more approachable and
              adaptable.
            </p>
          </article>
          <article className="pub-card">
            <h2>Core Objectives</h2>
            <ul>
              <li>Capture local facial landmarks and compute scalar EAR reliably.</li>
              <li>Distinguish natural blinks from intentional dots and dashes.</li>
              <li>Recover cleanly from tracking interruptions without garbled text.</li>
              <li>Support bilingual/regional voice output and consented caregiver help.</li>
            </ul>
          </article>
          <article className="pub-card">
            <h2>Proposed System</h2>
            <p>
              A modular FastAPI + React system featuring a local Dlib vision loop,
              4-step timing calibration, Morse & scanning interfaces, multi-algorithm
              research bench, and role-separated portals for communicators,
              caregivers, and system administrators.
            </p>
          </article>
        </div>
      </>
    );
  }

  if (page === "Features") {
    return (
      <>
        <Breadcrumbs current="Features" />
        <header className="pub-page-head">
          <span className="pub-kicker">Features</span>
          <h1>Assistive & AI Capabilities</h1>
          <p className="pub-lead">
            Compare instant guest functionality with full persistent account features.
          </p>
        </header>
        <div className="pub-grid-3" style={{ marginBottom: 24 }}>
          <article className="pub-card">
            <h2>Assistive Input</h2>
            <p>
              Morse decoding (A–Z, 0–9, punctuation), adjustable row-column scanning
              virtual keyboard, pause mode, undo/redo history, and instant quick
              messages.
            </p>
          </article>
          <article className="pub-card">
            <h2>Intelligence & Accessibility</h2>
            <p>
              Prefix & edit-distance-1 word prediction, sentence completion, light/dark
              theme, high contrast, large text mode, reduced motion, and English, Hindi,
              Marathi interfaces.
            </p>
          </article>
          <article className="pub-card">
            <h2>Care & Administration</h2>
            <p>
              Authorized caregiver invitations, granular sharing vs help permissions,
              audit logging, dataset governance, ML model rollback, and verified SQLite
              backup/restore.
            </p>
          </article>
        </div>

        <h2>Guest vs Registered User Access</h2>
        <div className="pub-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Feature</th>
                <th>Guest Mode</th>
                <th>Registered User</th>
              </tr>
            </thead>
            <tbody>
              {FEATURE_MATRIX.map(([feature, g, u]) => (
                <tr key={feature}>
                  <td>{feature}</td>
                  <td>{g}</td>
                  <td>{u}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  if (page === "How it works") {
    return (
      <>
        <Breadcrumbs current="How It Works" />
        <header className="pub-page-head">
          <span className="pub-kicker">Technical Pipeline</span>
          <h1>How BlinkVaani Works</h1>
          <p className="pub-lead">
            From raw pixels to spoken sentences with temporal safety checks.
          </p>
        </header>
        <div className="pub-grid-2">
          <article className="pub-card">
            <h2>1. 68 Facial Landmarks & Quality Gate</h2>
            <p>
              Dlib locates the frontal face rectangle and predicts 68 facial
              coordinates. Before computing EAR, the tracker checks for single-face
              framing, frame boundary margin, brightness (mean 32–235), contrast
              (std &ge; 8), valid EAR bounds (0 &lt; EAR &le; 0.75), and
              bilateral eye symmetry.
            </p>
          </article>
          <article className="pub-card">
            <h2>2. Eye Aspect Ratio (EAR) & Hysteresis</h2>
            <p>
              Each eye's 6 points yield a scale-invariant vertical-to-horizontal ratio.
              An open eye arms the detector; closures below personal threshold begin a
              timed event with a 1.06× hysteresis exit threshold and 0.45s gap reset so
              momentary head turns do not emit false characters.
            </p>
          </article>
          <article className="pub-card">
            <h2>3. Classifier vs Rule Interpretation</h2>
            <p>
              Reopening extracts 11 features (duration, min/max/mean/std EAR,
              left/right ratios, symmetry, closure/reopening velocity, and sample
              count). Either calibrated timing thresholds or an activated joblib ML
              model (&ge; 0.70 probability confidence) labels natural, short, long, or
              command closures.
            </p>
          </article>
          <article className="pub-card">
            <h2>4. Morse Decoding & Control Scanning</h2>
            <p>
              Short signals add dots and long signals add dashes. Configurable letter
              gaps look up ITU Morse characters, word pauses add spaces, and a sustained
              command closure switches into control/keyboard scanning where a single
              blink activates the highlighted control.
            </p>
          </article>
        </div>
      </>
    );
  }

  if (page === "Research") {
    return (
      <>
        <Breadcrumbs current="Research & Technology" />
        <header className="pub-page-head">
          <span className="pub-kicker">Research & Engineering</span>
          <h1>Machine Learning & Field Trial Framework</h1>
          <p className="pub-lead">
            Designed to evaluate whether trained classifiers outperform personal timing
            rules on unseen participants.
          </p>
        </header>
        <div className="pub-grid-2">
          <article className="pub-card">
            <h2>Algorithms & Training Pipeline</h2>
            <p>
              Our training pipeline (<code>blinkvaani/train.py</code>) compares six classifier
              families using participant-grouped splits (<code>GroupShuffleSplit</code> test holdout
              plus <code>GroupKFold</code> cross-validation with balanced sample weights):
            </p>
            <ul>
              <li>Logistic Regression & Support Vector Machine (SVM)</li>
              <li>Decision Tree & Random Forest</li>
              <li>Gradient Boosting & optional XGBoost</li>
              <li>Calibrated timing rules baseline (with 1-click rollback)</li>
            </ul>
          </article>
          <article className="pub-card">
            <h2>Controlled Field Trial Metrics</h2>
            <p>
              The Field Trials module evaluates communication effectiveness on
              structured protocols (Phrase, Idle, Natural, Short, Long):
            </p>
            <ul>
              <li>Character Error Rate (CER) & Word Error Rate (WER)</li>
              <li>Output Words per Minute (WPM) & Characters per Minute (CPM)</li>
              <li>Idle unintended symbols per tracked minute (false activation rate)</li>
              <li>Class precision, recall, F1, confusion matrices, and commit latency</li>
            </ul>
          </article>
        </div>
        <article className="pub-card" style={{ marginTop: 18 }}>
          <h2>Evidence & Verification Transparency</h2>
          <p>
            Automated software tests verify signal state transitions, participant
            split isolation, workbook formula escaping, and synthetic benchmark runs.
            Real-world human participant accuracy, speech intelligibility, and speed
            metrics are populated strictly from consented physical field trials run by
            researchers on local sessions and are never fabricated before collection.
          </p>
        </article>
      </>
    );
  }

  if (page === "Team") {
    return (
      <>
        <Breadcrumbs current="Our Team" />
        <header className="pub-page-head">
          <span className="pub-kicker">People</span>
          <h1>Our Team & Guidance</h1>
          <p className="pub-lead">
            Final-year Computer Engineering batch ({ACADEMIC_INFO.academicYear}) at{" "}
            {ACADEMIC_INFO.college}, {ACADEMIC_INFO.collegeLocation}.
          </p>
        </header>
        <TeamAndGuideGrid teamAssets={teamAssets} />
        <div style={{ marginTop: 22 }}>
          <CollegeCard teamAssets={teamAssets} />
        </div>
      </>
    );
  }

  if (page === "Contact") {
    return (
      <>
        <Breadcrumbs current="Contact" />
        <header className="pub-page-head">
          <span className="pub-kicker">Contact</span>
          <h1>Get in Touch</h1>
          <p className="pub-lead">
            Share feedback, accessibility questions, or academic review notes with the
            project team.
          </p>
        </header>
        <div className="pub-grid-2">
          <form className="pub-card form" onSubmit={submitContact}>
            <h2>Send a message</h2>
            <label>
              Your name (optional)
              <input
                maxLength={80}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Enter your name"
              />
            </label>
            <label>
              Email (optional)
              <input
                type="email"
                maxLength={120}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>
            <label>
              {t("Message to the project team")}
              <textarea
                required
                rows={4}
                maxLength={1800}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Write your question or feedback"
              />
            </label>
            <button className="primary">{t("Send feedback")}</button>
            {sent && (
              <p role="status">
                {t("Feedback received by the project administrator.")}
              </p>
            )}
          </form>

          <article className="pub-card">
            <h2>Academic Details</h2>
            <p>
              <strong>Project:</strong> {ACADEMIC_INFO.applicationName}
            </p>
            <p>
              <strong>Title:</strong> {ACADEMIC_INFO.academicTitle}
            </p>
            <p>
              <strong>Department:</strong> {ACADEMIC_INFO.department}
            </p>
            <p>
              <strong>Institution:</strong> {ACADEMIC_INFO.college},{" "}
              {ACADEMIC_INFO.collegeLocation}
            </p>
            <p>
              <strong>University:</strong> {ACADEMIC_INFO.university}
            </p>
            <p>
              <strong>Project Guide:</strong> {PROJECT_GUIDE.name}
            </p>
          </article>
        </div>
      </>
    );
  }

  // Privacy & Terms
  return (
    <>
      <Breadcrumbs current="Privacy & Terms" />
      <header className="pub-page-head">
        <span className="pub-kicker">Privacy & Terms</span>
        <h1>Data Protection, Consent & Prototype Terms</h1>
        <p className="pub-lead">
          Privacy-first handling across camera frames, guest sessions, accounts, and
          research datasets.
        </p>
      </header>
      <div className="pub-grid-2">
        <article className="pub-card">
          <h2>Camera & Measurement Privacy</h2>
          <p>
            Live camera frames run locally on your laptop and are discarded
            immediately without video recording. Hosted domain builds do not access
            any remote server camera. Research CSV exports store numeric EAR and
            timing measurements only when pseudonymous IDs and explicit consent are
            recorded.
          </p>
        </article>
        <article className="pub-card">
          <h2>Guest Mode vs Registered Accounts</h2>
          <p>
            Guest mode operates cleanly without creating a server account: typed
            messages remain ephemeral in your browser session and preferences can be
            cleared at any time. Registered accounts store saved data strictly scoped
            to their owner, with full export and deletion rights in Settings.
          </p>
        </article>
        <article className="pub-card">
          <h2>Caregiver & Research Consent</h2>
          <p>
            Sharing a message or sending an assistance request delivers a copy only to
            caregivers you explicitly accepted, with independent message/help toggles.
            Removing a caregiver link cascades and removes shared deliveries. Saved
            field trials require separate explicit opt-in before appearing in aggregate
            analytics.
          </p>
        </article>
        <article className="pub-card">
          <h2>Academic Scope & Limitations</h2>
          <p>
            BlinkVaani AI is a Computer Engineering assistive communication prototype,
            not a certified medical device or emergency call replacement. Always
            maintain established emergency contacts when supporting vulnerable users.
          </p>
        </article>
      </div>
    </>
  );
}

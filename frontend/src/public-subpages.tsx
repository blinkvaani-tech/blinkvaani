import React, { FormEvent, useState } from "react";
import { ACADEMIC_INFO, PROJECT_GUIDE, TEAM_MEMBERS } from "./team-config";
import { FAQ_ITEMS } from "./seo-config";
import { FULL_RESOURCE_ARTICLES, FullResourceArticle } from "./seo-articles";
import { api, go } from "./shared";
import { UILanguage } from "./ui-language";
import { localCopy } from "./localized";
import {
  AcademicDetailsCard,
  Breadcrumbs,
  GuestAccessCard,
  GuideDetailsCard,
  navClick,
  PUBLIC_NAV_ITEMS,
  PublicProps,
  TeamMemberCard,
} from "./public-site";

type FeatureCategory = "all" | "communication" | "ai" | "care";

const FEATURE_CARDS: Array<{
  category: Exclude<FeatureCategory, "all">;
  badge: string;
  icon: string;
  title: string;
  description: string;
  tags: string[];
}> = [
  {
    category: "communication",
    badge: "Communication",
    icon: "◉",
    title: "Eye-to-Text Morse Composer",
    description:
      "Translate calibrated short and long blinks into ITU Morse letters, numbers, and punctuation with undo/redo history and clear buffer recovery.",
    tags: ["A–Z, 0–9, Symbols", "Auto Letter/Word Pause"],
  },
  {
    category: "communication",
    badge: "Communication",
    icon: "♬",
    title: "Multilingual Voice & Quick Board",
    description:
      "Speak composed messages aloud via local Windows voices in English, Hindi, and Marathi with adjustable speaking speed, volume, and custom quick phrases.",
    tags: ["English · Hindi · Marathi", "Up to 25 Custom Phrases"],
  },
  {
    category: "communication",
    badge: "Communication",
    icon: "⌨",
    title: "Hands-Free Scanning Keyboard",
    description:
      "Use sustained blinks to switch into automatic row-then-column scanning across keys, word completions, speak, clear, copy, and download.",
    tags: ["Row-Column Scan", "Configurable Interval"],
  },
  {
    category: "ai",
    badge: "AI & Vision",
    icon: "◎",
    title: "Dlib 68-Landmark EAR Vision",
    description:
      "Local OpenCV + Dlib tracking measures bilateral Eye Aspect Ratio (EAR) while enforcing lighting, framing, symmetry, and head-presence quality gates.",
    tags: ["68 Facial Points", "Loopback Privacy"],
  },
  {
    category: "ai",
    badge: "AI & Vision",
    icon: "⚡",
    title: "Personalized 4-Stage Calibration",
    description:
      "Record relaxed open-eye samples plus natural, short, and long blink examples to derive overlap-checked personal timing cutoffs.",
    tags: ["Up to 10 Profiles", "Guest or Account Saved"],
  },
  {
    category: "ai",
    badge: "AI & Vision",
    icon: "❖",
    title: "Adaptive ML Blink Classifier",
    description:
      "Compare Logistic Regression, SVM, Decision Tree, Random Forest, Gradient Boosting, and optional XGBoost on 11 EAR/velocity features with confidence gating.",
    tags: ["Confidence >= 0.70", "1-Click Rules Rollback"],
  },
  {
    category: "care",
    badge: "Care & Portals",
    icon: "◇",
    title: "Caregiver Alerts & Inbox",
    description:
      "Communicators invite verified caregivers, toggle separate message-sharing vs help permissions, and see confirmation timestamps upon acknowledgment.",
    tags: ["Consent-Scoped", "Acknowledgment Tracking"],
  },
  {
    category: "care",
    badge: "Care & Portals",
    icon: "⚑",
    title: "Accessibility & Admin Governance",
    description:
      "Light/Dark/High-Contrast themes, large typography, reduced motion, full JSON/Excel user data export, and a 15-page Admin management portal.",
    tags: ["WCAG 2.1 AA", "15 Admin Pages"],
  },
];

const PIPELINE_STAGES = [
  {
    id: "capture",
    step: "01",
    short: "Capture & Align",
    title: "Webcam Capture & 68-Point Facial Landmarks",
    input: "Grayscale camera frame resized to 480px width on localhost.",
    process:
      "Dlib frontal face detector locates the user's face and aligns 68 anatomical landmarks around the jawline, brows, nose, mouth, and both left/right eyes.",
    output: "6 coordinate points per eye + framing/lighting diagnostic.",
  },
  {
    id: "ear",
    step: "02",
    short: "EAR & Quality Gate",
    title: "Eye Aspect Ratio & Tracking Quality Validation",
    input: "12 eye corner/eyelid landmark coordinates + frame luminance stats.",
    process:
      "Computes bilateral EAR = (||p2-p6|| + ||p3-p5||) / (2 * ||p1-p4||). Rejects multi-face frames, poor contrast/brightness, boundary clipping, and left/right asymmetry (> 0.21).",
    output: "Validated scalar EAR stream with 1.06× hysteresis state transitions.",
  },
  {
    id: "classify",
    step: "03",
    short: "Classify & Decode",
    title: "Blink Event Classification & Morse Decoder",
    input: "11 extracted closure features (duration, min/mean/max/std EAR, velocity).",
    process:
      "Filters out brief natural blinks; labels intentional closures as Dot (•), Dash (━), or Command using personal thresholds or an active ML classifier (>= 0.70 confidence).",
    output: "Committed ITU Morse character on letter pause, or scan mode toggle.",
  },
  {
    id: "act",
    step: "04",
    short: "Predict & Output",
    title: "Word Prediction, Speech & Caregiver Actions",
    input: "Composed draft buffer + user vocabulary + language settings.",
    process:
      "Suggests next words (prefix + edit-distance-1), offers quick phrases, speaks aloud using local Windows TTS, saves encrypted-at-rest account history, or alerts connected caregivers.",
    output: "Audible voice, downloadable text, saved record, or acknowledged help alert.",
  },
];

export function PublicSubpage({ page, teamAssets, notice }: PublicProps) {
  const language = React.useContext(UILanguage);
  const t = (s: string) => localCopy(s, language);
  const [feedback, setFeedback] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactName, setContactName] = useState("");
  const [sent, setSent] = useState(false);
  const [featureFilter, setFeatureFilter] = useState<FeatureCategory>("all");
  const [pipelineStage, setPipelineStage] = useState(0);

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

  if (page === "About") {
    return (
      <>
        <Breadcrumbs current="About Project" />
        <header className="pub-page-head">
          <span className="pub-kicker">About Project</span>
          <h1>{ACADEMIC_INFO.academicTitle}</h1>
          <p className="pub-lead">
            A privacy-first Computer Engineering project turning eye blinks into
            independent speech and text at {ACADEMIC_INFO.college} (
            {ACADEMIC_INFO.university}, {ACADEMIC_INFO.academicYear}).
          </p>
        </header>
        <div className="pub-grid-2">
          <article className="pub-card">
            <div className="feature-icon" aria-hidden="true">
              01
            </div>
            <h2>Problem Statement</h2>
            <p>
              Individuals with severe speech or mobility limitations often retain
              deliberate eye-blink control while finding touchscreens or keyboards
              unreachable. Naive blink counters fail in practice because natural
              reflex blinking triggers unintended letters.
            </p>
          </article>
          <article className="pub-card">
            <div className="feature-icon" aria-hidden="true">
              02
            </div>
            <h2>Motivation</h2>
            <p>
              Dedicated infrared gaze trackers remain expensive and clinical.
              Leveraging computer vision and personal machine learning models over a
              standard laptop webcam makes assistive communication accessible and
              portable.
            </p>
          </article>
          <article className="pub-card">
            <div className="feature-icon" aria-hidden="true">
              03
            </div>
            <h2>Core Objectives</h2>
            <ul>
              <li>Track 68 facial landmarks locally and validate lighting &amp; framing.</li>
              <li>Differentiate natural reflex blinks from deliberate dots and dashes.</li>
              <li>Offer 1-click Text-to-Speech in English, Hindi, and Marathi.</li>
              <li>Provide consented caregiver alerts without leaking private drafts.</li>
            </ul>
          </article>
          <article className="pub-card">
            <div className="feature-icon" aria-hidden="true">
              04
            </div>
            <h2>Proposed System</h2>
            <p>
              Combines a real-time FastAPI + WebSocket vision service, 4-stage
              personal calibration, Morse &amp; row-column scan composer, guest trial
              mode, and 3 isolated dashboards (User, Caregiver, and 15-page Admin).
            </p>
          </article>
        </div>
        <GuestAccessCard />
      </>
    );
  }

  if (page === "Features") {
    const visibleFeatures = FEATURE_CARDS.filter(
      (item) => featureFilter === "all" || item.category === featureFilter,
    );
    return (
      <>
        <Breadcrumbs current="Features" />
        <header className="pub-page-head">
          <span className="pub-kicker">Features</span>
          <h1>Capabilities Designed Around Usability</h1>
          <p className="pub-lead">
            Explore assistive input tools, intelligent eye-blink recognition, and
            role-isolated collaboration.
          </p>
        </header>

        <div
          className="pub-tabs"
          role="tablist"
          aria-label="Filter features by category"
        >
          {(
            [
              ["all", "All Features"],
              ["communication", "Communication"],
              ["ai", "AI & Vision"],
              ["care", "Care & Portals"],
            ] as const
          ).map(([key, name]) => (
            <button
              key={key}
              type="button"
              role="tab"
              className="pub-tab"
              aria-selected={featureFilter === key}
              onClick={() => setFeatureFilter(key)}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="pub-grid-2">
          {visibleFeatures.map((item) => (
            <article className="pub-card" key={item.title}>
              <div className="row" style={{ marginBottom: 10 }}>
                <div className="feature-icon" aria-hidden="true" style={{ marginBottom: 0 }}>
                  {item.icon}
                </div>
                <span className="pub-kicker" style={{ marginBottom: 0 }}>
                  {item.badge}
                </span>
              </div>
              <h2>{item.title}</h2>
              <p>{item.description}</p>
              <div className="pub-badge-row">
                {item.tags.map((tag) => (
                  <span className="pub-chip" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>

        <GuestAccessCard />
      </>
    );
  }

  if (page === "How it works") {
    const current = PIPELINE_STAGES[pipelineStage];
    return (
      <>
        <Breadcrumbs current="How It Works" />
        <header className="pub-page-head">
          <span className="pub-kicker">Interactive System Pipeline</span>
          <h1>How BlinkVaani Works</h1>
          <p className="pub-lead">
            Select any stage in the pipeline below to inspect how video frames
            transform into speech and caregiver actions.
          </p>
        </header>

        <div
          className="pipeline-track"
          role="group"
          aria-label="BlinkVaani processing pipeline stages"
        >
          {PIPELINE_STAGES.map((stage, index) => (
            <React.Fragment key={stage.id}>
              <button
                type="button"
                className="pipeline-node"
                aria-pressed={pipelineStage === index}
                onClick={() => setPipelineStage(index)}
              >
                <small>Stage {stage.step}</small>
                <strong>{stage.short}</strong>
                <span>{stage.title}</span>
              </button>
              {index < PIPELINE_STAGES.length - 1 && (
                <div className="pipeline-connector" aria-hidden="true">
                  →
                </div>
              )}
            </React.Fragment>
          ))}
        </div>

        <section className="pipeline-detail" aria-live="polite">
          <span className="pub-kicker">
            Stage {current.step} · Active Inspection
          </span>
          <h2>{current.title}</h2>
          <div className="pub-grid-3" style={{ marginTop: 14 }}>
            <div className="academic-item">
              <small>Input</small>
              <strong>{current.input}</strong>
            </div>
            <div className="academic-item">
              <small>Processing</small>
              <strong>{current.process}</strong>
            </div>
            <div className="academic-item">
              <small>Output</small>
              <strong>{current.output}</strong>
            </div>
          </div>
          <div className="pub-cta-row" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="pub-btn-secondary"
              disabled={pipelineStage === 0}
              onClick={() => setPipelineStage((s) => Math.max(0, s - 1))}
            >
              ← Previous Stage
            </button>
            <button
              type="button"
              className="pub-btn-primary"
              disabled={pipelineStage === PIPELINE_STAGES.length - 1}
              onClick={() =>
                setPipelineStage((s) =>
                  Math.min(PIPELINE_STAGES.length - 1, s + 1),
                )
              }
            >
              Next Stage →
            </button>
          </div>
        </section>

        <div className="pub-grid-2">
          <article className="pub-card">
            <h3>Eye Aspect Ratio (EAR) Formula</h3>
            <p>
              Each eye's 6 clockwise landmarks compute a scale-invariant ratio:
              <code>EAR = (||p2-p6|| + ||p3-p5||) / (2 * ||p1-p4||)</code>.
              Closing drops vertical height while horizontal width remains stable.
            </p>
          </article>
          <article className="pub-card">
            <h3>Safety &amp; Recovery Guarantees</h3>
            <p>
              Captures enforce single-face detection, brightness bounds, and
              symmetrical left/right EAR checks. Capture interruptions exceeding
              0.45s reset the pending closure so noise never corrupts text.
            </p>
          </article>
        </div>
      </>
    );
  }

  if (page === "Team") {
    return (
      <>
        <Breadcrumbs current="Our Team" />
        <header className="pub-page-head">
          <span className="pub-kicker">Project Team &amp; Academic Details</span>
          <h1>Our Team &amp; Guidance</h1>
          <p className="pub-lead">
            Developed by {ACADEMIC_INFO.degreeProgram} students (
            {ACADEMIC_INFO.academicYear}) at {ACADEMIC_INFO.college},{" "}
            {ACADEMIC_INFO.collegeLocation}.
          </p>
        </header>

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
        <GuestAccessCard />
      </>
    );
  }

  if (page === "Contact") {
    return (
      <>
        <Breadcrumbs current="Contact" />
        <header className="pub-page-head">
          <span className="pub-kicker">Contact &amp; Feedback</span>
          <h1>Get in Touch</h1>
          <p className="pub-lead">
            Share feedback, accessibility questions, or academic review notes with
            the project team.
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

          <article className="pub-card pub-institute-card">
            <span className="pub-kicker">Institution &amp; Project Info</span>
            <h2>Academic Contact Summary</h2>
            <div className="academic-grid">
              <div className="academic-item">
                <small>Application</small>
                <strong>{ACADEMIC_INFO.applicationName}</strong>
              </div>
              <div className="academic-item">
                <small>Batch</small>
                <strong>{ACADEMIC_INFO.academicYear}</strong>
              </div>
              <div className="academic-item">
                <small>Project Guide</small>
                <strong>{PROJECT_GUIDE.name}</strong>
              </div>
              <div className="academic-item">
                <small>Department</small>
                <strong>{ACADEMIC_INFO.department}</strong>
              </div>
              <div className="academic-item academic-item-wide">
                <small>Institution</small>
                <strong>
                  {ACADEMIC_INFO.college}, {ACADEMIC_INFO.collegeLocation}
                </strong>
              </div>
              <div className="academic-item academic-item-wide">
                <small>University</small>
                <strong>{ACADEMIC_INFO.university}</strong>
              </div>
            </div>
          </article>
        </div>
      </>
    );
  }

  if (page === "Research") {
    return (
      <>
        <Breadcrumbs current="Research & ML" />
        <header className="pub-page-head">
          <span className="pub-kicker">Academic Machine Learning Study</span>
          <h1>Machine Learning &amp; Eye-Blink Research Methodology</h1>
          <p className="pub-lead">
            Participant-grouped blink classification combining 11 extracted Eye Aspect
            Ratio and velocity features with safety gating and timing rules fallback.
          </p>
        </header>

        <div className="pub-grid-2">
          <article className="pub-card">
            <h2>11 Extracted Blink Features</h2>
            <p>
              Each completed eye closure yields 11 scalar metrics without storing
              camera pixels: duration, minimum EAR, mean EAR, maximum EAR, standard
              deviation, left ratio, right ratio, symmetry, closure speed, reopening
              speed, and frame sample count.
            </p>
          </article>
          <article className="pub-card">
            <h2>Models Compared Under GroupKFold</h2>
            <p>
              The administrator training studio evaluates Logistic Regression,
              Linear SVM, Decision Tree, Random Forest, Gradient Boosting, and
              optional XGBoost using participant-grouped splits so one person's blinks
              never leak across training and test folds.
            </p>
          </article>
          <article className="pub-card">
            <h2>Safety Gating &amp; Rules Fallback</h2>
            <p>
              Active desktop models require prediction probability at or above{" "}
              <code>0.70</code>; ambiguous events route back to calibrated duration
              thresholds or flag as uncertain. Administrators can revert to timing
              rules cleanly in one action.
            </p>
          </article>
          <article className="pub-card">
            <h2>Dlib vs MediaPipe Feature Domain Separation</h2>
            <p>
              Dlib 68-point desktop predictors and MediaPipe WebAssembly face meshes
              differ in landmark geometry. Online browser sessions use calibrated
              MediaPipe rules unless an independently validated MediaPipe model is
              approved.
            </p>
          </article>
        </div>

        <article className="pub-card" style={{ marginTop: 20 }}>
          <span className="pub-kicker">Field Trials &amp; Scope</span>
          <h2>Academic Prototype Statement</h2>
          <p>
            Signed-in users may record structured Morse practice sessions and field
            trial logs under explicit research consent. BlinkVaani AI does not report
            unverified clinical effectiveness claims or synthetic accuracy figures.
          </p>
          <div className="pub-cta-row">
            <a
              href="/how-it-works"
              className="pub-btn-primary"
              onClick={(e) => navClick(e, "How it works")}
            >
              Inspect Interactive Pipeline →
            </a>
            <a
              href="/resources/mediapipe-vs-dlib-eye-tracking"
              className="pub-btn-outline"
              onClick={(e) => navClick(e, "Resource:mediapipe-vs-dlib-eye-tracking")}
            >
              Read MediaPipe vs Dlib Guide
            </a>
          </div>
        </article>
      </>
    );
  }

  if (page === "Resources") {
    return (
      <>
        <Breadcrumbs current="Resources" />
        <header className="pub-page-head">
          <span className="pub-kicker">Technical Guides</span>
          <h1>Educational Guides &amp; Assistive AI Resources</h1>
          <p className="pub-lead">
            Original guides written by the BlinkVaani AI engineering team covering
            blink communication fundamentals, EAR formulas, Morse design, and privacy.
          </p>
        </header>
        <div className="pub-grid-2">
          {FULL_RESOURCE_ARTICLES.map((article: FullResourceArticle) => (
            <article className="pub-card" key={article.slug}>
              <span className="pub-kicker">
                {article.kicker} · {article.readMinutes} min read
              </span>
              <h2>{article.title}</h2>
              <p>{article.summary}</p>
              <p className="pub-hero-note">
                By {article.author} · Updated {article.updatedAt}
              </p>
              <a
                href={article.path}
                className="pub-btn-outline"
                onClick={(e) => navClick(e, article.pageKey)}
              >
                Read article →
              </a>
            </article>
          ))}
        </div>
        <GuestAccessCard />
      </>
    );
  }

  if (page.startsWith("Resource:")) {
    const slug = page.slice("Resource:".length);
    const article =
      FULL_RESOURCE_ARTICLES.find((a) => a.slug === slug) ||
      FULL_RESOURCE_ARTICLES[0];
    return (
      <>
        <Breadcrumbs
          current={article.title}
          parent={{ label: "Resources", path: "/resources", pageKey: "Resources" }}
        />
        <article className="pub-page-head">
          <span className="pub-kicker">
            {article.kicker} · {article.readMinutes} min read
          </span>
          <h1>{article.title}</h1>
          <p className="pub-lead">{article.summary}</p>
          <p className="pub-hero-note">
            Author: {article.author} · Published {article.publishedAt} · Updated{" "}
            {article.updatedAt}
          </p>
        </article>
        <div className="pub-grid-2">
          {article.sections.map((sec) => (
            <section className="pub-card" key={sec.heading}>
              <h2>{sec.heading}</h2>
              {sec.paragraphs.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </section>
          ))}
        </div>
        <section className="pub-card" style={{ marginTop: 20 }}>
          <h2>Related BlinkVaani Pages</h2>
          <div className="pub-cta-row">
            {article.relatedPaths.map((rel) => {
              const targetKey =
                rel.path === "/guest"
                  ? "Live demo"
                  : rel.path.startsWith("/resources/")
                    ? "Resource:" + rel.path.slice("/resources/".length)
                    : PUBLIC_NAV_ITEMS.find((i) => i.path === rel.path)?.page ||
                      (rel.path === "/faq"
                        ? "FAQ"
                        : rel.path === "/privacy"
                          ? "Privacy"
                          : "Home");
              return (
                <a
                  key={rel.path}
                  href={rel.path}
                  className="pub-btn-outline"
                  onClick={(e) => navClick(e, targetKey, rel.path === "/guest")}
                >
                  {rel.label} →
                </a>
              );
            })}
          </div>
        </section>
      </>
    );
  }

  if (page === "FAQ") {
    return (
      <>
        <Breadcrumbs current="FAQ" />
        <header className="pub-page-head">
          <span className="pub-kicker">Help &amp; Questions</span>
          <h1>Frequently Asked Questions</h1>
          <p className="pub-lead">
            Clear answers about BlinkVaani AI guest demo access, on-device camera
            privacy, Morse calibration, supported languages, and academic scope.
          </p>
        </header>
        <section className="pub-section pub-faq" style={{ marginTop: 12 }}>
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} open>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </section>
        <GuestAccessCard />
      </>
    );
  }

  // Privacy & Terms
  return (
    <>
      <Breadcrumbs current="Privacy & Terms" />
      <header className="pub-page-head">
        <span className="pub-kicker">Privacy &amp; Terms</span>
        <h1>Data Protection, Consent &amp; Prototype Terms</h1>
        <p className="pub-lead">
          Privacy-first handling across camera frames, guest sessions, accounts,
          and consent-driven sharing.
        </p>
      </header>
      <div className="pub-grid-2">
        <article className="pub-card">
          <h2>Camera &amp; Measurement Privacy</h2>
          <p>
            Live camera frames run locally on your laptop and are discarded
            immediately without video recording. Hosted domain builds never access
            a remote server webcam. Numeric measurements export only with explicit
            pseudonymous codes and consent.
          </p>
        </article>
        <article className="pub-card">
          <h2>Guest Mode vs Registered Accounts</h2>
          <p>
            Guest mode operates cleanly without creating a server account: composed
            text remains ephemeral in browser session storage and temporary settings
            can be cleared anytime. Registered accounts give owners export and
            deletion control.
          </p>
        </article>
        <article className="pub-card">
          <h2>Caregiver &amp; Research Consent</h2>
          <p>
            Shared messages and help requests deliver only to explicitly accepted
            caregivers with independent permission toggles. Removing a link deletes
            associated deliveries, and aggregate trial insights require separate opt-in.
          </p>
        </article>
        <article className="pub-card">
          <h2>Academic Scope &amp; Limitations</h2>
          <p>
            BlinkVaani AI is a Computer Engineering assistive communication prototype,
            not a certified medical device or emergency replacement. Always maintain
            established emergency contacts for urgent assistance.
          </p>
        </article>
      </div>
    </>
  );
}

export { go };

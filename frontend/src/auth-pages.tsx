import React, { FormEvent, useState } from "react";
import { api, go, StudioProps } from "./shared";
import { GoogleLogin } from "./google-login";
import { BrandLogoMark } from "./public-site";
import { UILanguage } from "./ui-language";
import { localCopy } from "./localized";

export function Auth({
  page,
  notice,
  refresh,
}: StudioProps & { page: string }) {
  const language = React.useContext(UILanguage);
  const t = (s: string) => localCopy(s, language);
  const [email, setEmail] = useState(
      () => sessionStorage.getItem("blink-email") || "",
    ),
    [remember, setRemember] = useState(false),
    [assisted, setAssisted] = useState(false),
    [otp, setOtp] = useState(false),
    [showPw, setShowPw] = useState(false),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [role, setRole] = useState("user"),
    [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState("");
  const actions: Record<string, string> = {
    "Sign in": "login",
    Register: "register",
    "Verify email": "verify",
    "Forgot password": "forgot",
    "Reset password": "reset",
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      sessionStorage.setItem("blink-email", email);
      const d = await api("auth/" + actions[page], {
        email,
        password,
        remember,
        assisted,
        name,
        role,
        code,
      });
      if (page === "Sign in") {
        await refresh();
        go(
          d.role === "admin"
            ? "Admin dashboard"
            : d.role === "caregiver"
              ? "Caregiver dashboard"
              : Object.keys(d.prefs).length
                ? "Dashboard"
                : "Onboarding",
        );
      } else {
        go(
          page === "Register"
            ? "Verify email"
            : page === "Forgot password"
              ? "Reset password"
              : "Sign in",
        );
        setTimeout(() => notice(t(d.notice)), 50);
      }
    } catch (e) {
      setFeedback((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="card form" onSubmit={submit}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 32, height: 32, display: "inline-flex" }}>
            <BrandLogoMark />
          </span>
          <strong>BlinkVaani AI</strong>
        </div>
        {page === "Sign in" ? (
          <>
            <h1>Welcome back</h1>
            <h2
              className="pub-hero-note"
              style={{ fontSize: 16, fontWeight: 500 }}
            >
              Sign in to access your personalized workspace.
            </h2>
          </>
        ) : (
          <>
            <h1>{t(page)}</h1>
            {page === "Forgot password" && (
              <p className="pub-hero-note">
                Enter your registered email to receive a single-use 6-digit OTP.
              </p>
            )}
            {page === "Reset password" && (
              <p className="pub-hero-note">
                Enter the 6-digit OTP sent to your email (expires in 15 minutes)
                and choose a new password.
              </p>
            )}
            {page === "Verify email" && (
              <p className="pub-hero-note">
                Enter the 6-digit OTP sent to your email to verify your account.
              </p>
            )}
          </>
        )}
        {page === "Register" && (
          <>
            <label>
              {t("Name")}
              <input
                required
                value={name}
                placeholder="Enter your full name"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              {t("Account type")}
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="user">{t("User")}</option>
                <option value="caregiver">{t("Caregiver")}</option>
              </select>
            </label>
          </>
        )}
        <label>
          {t("Email")}
          <input
            required
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {["Sign in", "Register", "Reset password"].includes(page) && (
          <div>
            <label htmlFor="auth-password">{t("Password")}</label>
            <div className="password-row">
              <input
                id="auth-password"
                type={showPw ? "text" : "password"}
                required
                minLength={page === "Sign in" ? 1 : 10}
                placeholder={
                  page === "Sign in"
                    ? "Enter your password"
                    : "Minimum 10 characters"
                }
                autoComplete={
                  page === "Sign in" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-pressed={showPw}
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
              >
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        )}
        {page === "Register" && (
          <label>
            <input
              type="checkbox"
              checked={assisted}
              onChange={(e) => setAssisted(e.target.checked)}
            />{" "}
            {t("A caregiver is helping me set up this account")}
          </label>
        )}
        {page === "Sign in" && (
          <>
            <label>
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />{" "}
              {t("Remember me on this device for 30 days")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={otp}
                onChange={(e) => setOtp(e.target.checked)}
              />{" "}
              {t("Use administrator authenticator")}
            </label>
            {otp && (
              <label>
                {t("Authenticator code")}
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
            )}
          </>
        )}
        {["Verify email", "Reset password"].includes(page) && (
          <label>
            {t("Email code")}
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={32}
              placeholder="Enter 6-digit OTP"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
        )}
        <button className="primary" disabled={busy}>
          {page === "Forgot password" ? t("Send OTP") : t(page)}
        </button>
        {feedback && <p role="alert">{t(feedback)}</p>}
        {["Sign in", "Register"].includes(page) && (
          <GoogleLogin role={page === "Register" ? role : "user"} />
        )}
        <div className="buttons">
          {["Sign in", "Register", "Forgot password", "Verify email"]
            .filter((n) => n !== page)
            .map((n) => (
              <a
                href={
                  n === "Sign in"
                    ? "/login"
                    : "/" + n.toLowerCase().replaceAll(" ", "-")
                }
                key={n}
                onClick={(e) => {
                  e.preventDefault();
                  go(n);
                }}
              >
                {n === "Register" ? "Create account" : t(n)}
              </a>
            ))}
        </div>
        {["Verify email", "Reset password"].includes(page) && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              const trimmedEmail = email.trim();
              if (busy) return;
              if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
                setFeedback("Enter a valid email address first.");
                return;
              }
              setBusy(true);
              try {
                const d = await api(
                  page === "Reset password" ? "auth/forgot" : "auth/resend",
                  { email: trimmedEmail },
                );
                setFeedback(d.notice);
              } catch (e) {
                setFeedback((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t(page === "Reset password" ? "Resend OTP" : "Resend code")}
          </button>
        )}
        <div className="buttons">
          <a
            className="btn"
            href="/guest"
            onClick={(e) => {
              e.preventDefault();
              go("Live demo", true);
            }}
          >
            Continue as Guest
          </a>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              go("Home");
            }}
          >
            Back to homepage
          </a>
        </div>
      </form>
    </div>
  );
}

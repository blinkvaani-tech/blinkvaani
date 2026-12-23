import React, { useEffect, useState } from "react";
import { api } from "./shared";
import { UILanguage } from "./ui-language";
import { localCopy } from "./localized";

export function GoogleLogin({
  link = false,
  role = "user",
}: {
  link?: boolean;
  role?: string;
}) {
  const language = React.useContext(UILanguage);
  const [enabled, setEnabled] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    api("google/status")
      .then((d) => setEnabled(d.enabled))
      .catch(() => {});
  }, []);
  if (!enabled) return null;
  async function start() {
    try {
      const qs = link
        ? "link=true"
        : new URLSearchParams({ role }).toString();
      const { url } = await api("google/start?" + qs, {});
      location.assign(url);
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <div className="buttons">
      <button type="button" onClick={start} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 6-1.1 8-3l-3.9-3a7.3 7.3 0 0 1-10.9-3.8H1.2v3.1A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.2 14.2a7.2 7.2 0 0 1 0-4.4V6.7H1.2a12 12 0 0 0 0 10.6l4-3.1Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.8a6.5 6.5 0 0 1 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.2 6.7l4 3.1A7.2 7.2 0 0 1 12 4.8Z"
          />
        </svg>
        {localCopy(
          link ? "Link my Google account" : "Continue with Google",
          language,
        )}
      </button>
      {link && (
        <button
          type="button"
          onClick={() =>
            api("google/unlink", {})
              .then(() => setMessage("Google sign-in removed."))
              .catch((e) => setMessage(e.message))
          }
        >
          {localCopy("Remove Google sign-in", language)}
        </button>
      )}
      {message && <p role="status">{localCopy(message, language)}</p>}
    </div>
  );
}

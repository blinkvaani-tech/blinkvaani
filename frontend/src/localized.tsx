import React from "react";
import { label, setUiNamesCache, UILanguage } from "./ui-language";

let dictCache: Record<string, [string, string]> | null = null;
let dictPromise: Promise<void> | null = null;

export function ensureTranslations(language: string): Promise<void> | null {
  if (language !== "hi-IN" && language !== "mr-IN") return null;
  if (dictCache) return null;
  if (!dictPromise) {
    dictPromise = import("./localized-dicts").then((m) => {
      dictCache = m.TRANSLATIONS;
      setUiNamesCache(m.UI_NAMES);
    });
  }
  return dictPromise;
}

// Only fixed interface strings pass through this dictionary. User content is rendered directly.
export function localCopy(text: string, language: string) {
  const index = language === "hi-IN" ? 0 : language === "mr-IN" ? 1 : undefined;
  if (index === undefined) return text;
  return dictCache?.[text]?.[index] ?? label(text, language);
}

export function WorkspaceHeading({ title }: { title: string }) {
  const language = React.useContext(UILanguage);
  return (
    <header className="pagehead">
      <div>
        <small>BLINKVAANI / WORKSPACE</small>
        <h1>{localCopy(title, language)}</h1>
      </div>
    </header>
  );
}

import React from "react";

export const UILanguage = React.createContext("en-US");

let namesCache: Record<string, [string, string]> | null = null;

export function setUiNamesCache(names: Record<string, [string, string]>) {
  namesCache = names;
}

export function label(s: string, language: string) {
  if (language !== "hi-IN" && language !== "mr-IN") return s;
  const idx = language === "hi-IN" ? 0 : 1;
  return namesCache?.[s]?.[idx] || s;
}

import { phrases, words } from "./shared";
const examples = [
  "I NEED WATER",
  "I NEED FOOD",
  "I NEED REST",
  "I NEED HELP",
  "I FEEL COLD",
  "I FEEL TIRED",
  "CALL MY FAMILY",
  "PLEASE CALL MY DOCTOR",
  "THANK YOU",
  "GOOD MORNING",
  "GOOD NIGHT",
  "HOW ARE YOU",
  "I WANT TO REST",
  "PLEASE HELP ME",
];
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++)
      next.push(
        Math.min(next[j] + 1, row[j + 1] + 1, row[j] + Number(a[i] !== b[j])),
      );
    row = next;
  }
  return row[b.length];
}
export function predict(text: string, personal: string[] = [], lang = "en-US") {
  const tokens = text.toUpperCase().split(/\s+/),
    prefix = tokens.pop() || "",
    prior = tokens.at(-1);
  if (!prefix && !prior) return [];
  const counts = new Map<string, number>();
  for (const sentence of [
    ...personal,
    ...(phrases[lang] || []),
    ...(lang === "en-US" ? examples : []),
  ]) {
    const s = sentence.toUpperCase().trim().split(/\s+/);
    s.forEach((w, i) => {
      if (w !== prefix && w.startsWith(prefix))
        counts.set(
          w,
          (counts.get(w) || 0) + (prior && s[i - 1] === prior ? 10 : 1),
        );
    });
  }
  if (prefix && lang === "en-US")
    for (const w of words)
      if (w !== prefix && w.startsWith(prefix) && !counts.has(w))
        counts.set(w, 0);
  if (!counts.size && prefix.length >= 3 && lang === "en-US")
    for (const w of words) if (distance(prefix, w) === 1) counts.set(w, 0);
  return [...counts.keys()]
    .sort((a, b) => counts.get(b)! - counts.get(a)!)
    .slice(0, 3);
}
export function complete(text: string, word: string) {
  return text.replace(/\S*$/, () => word) + " ";
}
export function sentences(text: string, personal: string[], lang: string) {
  const prefix = text.trim().toLocaleLowerCase();
  if (!prefix) return [];
  return [
    ...new Set([
      ...personal,
      ...(phrases[lang] || []),
      ...(lang === "en-US" ? examples : []),
    ]),
  ]
    .filter(
      (s) =>
        s.toLocaleLowerCase().startsWith(prefix) &&
        s.toLocaleLowerCase() !== prefix,
    )
    .slice(0, 3);
}
export function translatePhrase(text: string, lang: string) {
  const normalize = (s: string) =>
    s
      .trim()
      .toLocaleLowerCase()
      .replace(/[.!?।]+$/, "");
  for (const list of Object.values(phrases)) {
    const i = list.findIndex((s) => normalize(s) === normalize(text));
    if (i >= 0) return phrases[lang]?.[i];
  }
  return undefined;
}

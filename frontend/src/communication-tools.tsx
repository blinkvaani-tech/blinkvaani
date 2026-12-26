import React, { useEffect, useState } from "react";
import { phrases, speak, Prefs, StudioProps } from "./shared";
import { complete, predict, sentences } from "./language";
import { localCopy } from "./localized";
import { UILanguage } from "./ui-language";

function useCopy() {
  const language = React.useContext(UILanguage);
  return (text: string) => localCopy(text, language);
}

export function SpeechSettings({
  settings,
  onChange,
}: {
  settings: Prefs;
  onChange: (p: Prefs) => void;
}) {
  const t = useCopy();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const update = () => setVoices(synth.getVoices());
    update();
    synth.addEventListener("voiceschanged", update);
    return () => synth.removeEventListener("voiceschanged", update);
  }, []);
  const available = voices.filter(
    (v) =>
      v.localService &&
      v.lang.split("-")[0] === (settings.language || "en-US").split("-")[0],
  );
  return (
    <>
      <label>
        {t("Local speech voice")}
        <select
          value={
            available.some((v) => v.voiceURI === settings.voice)
              ? settings.voice
              : ""
          }
          onChange={(e) => onChange({ ...settings, voice: e.target.value })}
        >
          <option value="">
            {t(
              available.length
                ? "Automatic voice"
                : "No matching voice detected",
            )}
          </option>
          {available.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Speech rate")} ({settings.rate ?? 1}×)
        <input
          type="range"
          min=".5"
          max="2"
          step=".1"
          value={settings.rate ?? 1}
          onChange={(e) =>
            onChange({ ...settings, rate: Number(e.target.value) })
          }
        />
      </label>
      <label>
        {t("Speech volume")} ({Math.round((settings.volume ?? 1) * 100)}%)
        <input
          type="range"
          min="0"
          max="1"
          step=".05"
          value={settings.volume ?? 1}
          onChange={(e) =>
            onChange({ ...settings, volume: Number(e.target.value) })
          }
        />
      </label>
      <label>
        {t("Camera resolution")}
        <select
          value={settings.resolution || 640}
          onChange={(e) =>
            onChange({ ...settings, resolution: Number(e.target.value) })
          }
        >
          {[
            [320, 240],
            [640, 480],
            [1280, 720],
          ].map(([w, h]) => (
            <option key={w} value={w}>
              {w} × {h}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={settings.rowScan !== false}
          onChange={(e) => onChange({ ...settings, rowScan: e.target.checked })}
        />{" "}
        {t("Scan keyboard by row, then key")}
      </label>
    </>
  );
}

export function WordAssistant({
  prefs,
  portal,
}: Pick<StudioProps, "prefs" | "portal">) {
  const t = useCopy();
  const [draft, setDraft] = useState("");
  const lang = prefs.language || "en-US";
  const history = portal?.messages?.slice(0, 50).map((m) => m.body) || [];
  const personal = [...(prefs.phrases || []), ...history];
  const picks = predict(draft, personal, lang),
    lines = sentences(draft, personal, lang);
  return (
    <section className="card">
      <label>
        {t("Message draft")}
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={2000}
        />
      </label>
      <h2>{t("Suggested words")}</h2>
      <div className="buttons">
        {picks.map((w) => (
          <button key={w} onClick={() => setDraft(complete(draft, w))}>
            {w}
          </button>
        ))}
      </div>
      <h2>{t("Sentence completions")}</h2>
      {lines.length ? (
        lines.map((s) => (
          <button key={s} onClick={() => setDraft(s)}>
            {s}
          </button>
        ))
      ) : (
        <p>{t("Start a phrase to find matching completions.")}</p>
      )}
    </section>
  );
}
const groups: [string, number[]][] = [
  ["Basic needs", [0, 1, 2, 6]],
  ["Healthcare", [7, 8, 9, 10]],
  ["Daily communication", [11, 12, 4, 5, 13]],
  ["Family", [3, 14, 15]],
];
export function QuickMessages({
  prefs,
  savePrefs,
  notice,
}: Pick<StudioProps, "prefs" | "savePrefs" | "notice">) {
  const t = useCopy();
  const [value, setValue] = useState(""),
    [editing, setEditing] = useState<number | null>(null);
  const custom = prefs.phrases || [],
    fav = prefs.favoritePhrases || [],
    lang = prefs.language || "en-US",
    built = phrases[lang] || phrases["en-US"];
  function play(s: string) {
    try {
      speak(s, lang, prefs, notice);
    } catch (e) {
      notice((e as Error).message);
    }
  }
  async function move(i: number, delta: number) {
    const copy = [...custom];
    [copy[i], copy[i + delta]] = [copy[i + delta], copy[i]];
    if (!(await savePrefs({ ...prefs, phrases: copy }))) return;
    setEditing(null);
    setValue("");
  }
  const group = (name: string, list: string[]) => (
    <section className="card" key={name}>
      <h2>{t(name)}</h2>
      <div className="buttons">
        {list.map((s) => (
          <button key={s} onClick={() => play(s)}>
            {s}
          </button>
        ))}
      </div>
    </section>
  );
  return (
    <>
      {fav.length > 0 && group("Favorites", fav)}
      {groups.map(([name, indices]) =>
        group(
          name,
          indices.map((i) => built[i]),
        ),
      )}
      <section className="card">
        <h2>{t("Personal phrases")}</h2>
        {custom.map((s, i) => (
          <div className="item" key={s}>
            <button onClick={() => play(s)}>{s}</button>
            <div className="buttons">
              <button
                aria-pressed={fav.includes(s)}
                aria-label={t("Favorite") + " " + s}
                onClick={() =>
                  savePrefs({
                    ...prefs,
                    favoritePhrases: fav.includes(s)
                      ? fav.filter((f) => f !== s)
                      : [...fav, s],
                  })
                }
              >
                ★
              </button>
              <button
                onClick={() => {
                  setEditing(i);
                  setValue(s);
                }}
              >
                {t("Edit")}
              </button>
              <button
                disabled={i === 0}
                aria-label={t("Move up") + " " + s}
                onClick={() => move(i, -1)}
              >
                ↑
              </button>
              <button
                disabled={i === custom.length - 1}
                aria-label={t("Move down") + " " + s}
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                onClick={async () => {
                  const saved = await savePrefs({
                    ...prefs,
                    phrases: custom.filter((_, n) => n !== i),
                    favoritePhrases: fav.filter((f) => f !== s),
                  });
                  if (saved) {
                    setEditing(null);
                    setValue("");
                  }
                }}
              >
                {t("Delete")}
              </button>
            </div>
          </div>
        ))}
        <label>
          {t("Personal phrase")}
          <input
            value={value}
            maxLength={120}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <button
          onClick={async () => {
            const v = value.trim();
            if (!v || custom.some((s, i) => i !== editing && s === v)) {
              notice(t("Enter a unique phrase."));
              return;
            }
            if (editing === null && custom.length >= 25) {
              notice(t("You can save up to 25 personal phrases."));
              return;
            }
            const saved = await savePrefs({
              ...prefs,
              phrases:
                editing === null
                  ? [...custom, v]
                  : custom.map((s, i) => (i === editing ? v : s)),
              favoritePhrases: fav.map((s) =>
                editing !== null && s === custom[editing] ? v : s,
              ),
            });
            if (saved) {
              setEditing(null);
              setValue("");
            }
          }}
        >
          {t(editing === null ? "Add phrase" : "Save phrase")}
        </button>
        <button onClick={() => window.speechSynthesis?.cancel()}>
          {t("Stop speech")}
        </button>
      </section>
    </>
  );
}

import React, { FormEvent, useEffect, useState } from "react";
import { api } from "./shared";

const endpoint = "admin/ml";
const percent = (n: number) => (100 * n).toFixed(1) + "%";
type Study = {id: string; name: string; events: number; participants: number; features: string[]; classes: Record<string, number>; imported: string};
type Version = {version: string; selected: string; events: number; participants: number; evaluated: boolean};
type Library = {datasets: Study[]; versions: Version[]; active: string | null; algorithms: string[]; training: boolean};
type Score = {precision: number; recall: number; "f1-score": number; support: number};
type Metrics = {accuracy: number; macro_f1: number; per_class: Record<string, Score>; confusion: number[][]; confusion_labels: string[]};
type Report = {version: string; selected: string; events: number; participants: number; validation_folds?: number; test_events?: number; test_participants?: number; mean_single_event_inference_ms?: number; held_out?: Record<string, Metrics>; models: Record<string, Metrics>; labels: string[]};

export function AdminML({page}: {page: string}) {
  const [library, setLibrary] = useState<Library | null>(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const refresh = () => setRevision(n => n + 1);
  useEffect(() => {
    let current = true;
    api(endpoint).then(result => { if (current) { setLibrary(result); setError(""); } })
      .catch(e => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [revision, page]);
  if (!library || error)
    return <section className="card" role="status">{error || "Loading research library…"} {error && <button onClick={refresh}>Retry</button>}</section>;
  if (page === "Dataset management") return <Datasets library={library} refresh={refresh}/>;
  if (page === "Model training") return <Training library={library} refresh={refresh}/>;
  return <Models library={library} refresh={refresh}/>;
}

type PanelProps = {library: Library; refresh: () => void};

function Datasets({library, refresh}: PanelProps) {
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return;
    const form = e.currentTarget;
    setBusy(true);
    try {
      if (file.size > 2_000_000) throw Error("Choose a CSV under 2 MB.");
      const result = await api(endpoint + "/datasets", {name, content: await file.text(), authorized: consent});
      setMessage("Imported " + result.name + " · " + result.events + " validated events.");
      form.reset(); setName(""); setFile(null); setConsent(false); refresh();
    } catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    <form className="card form" onSubmit={submit}>
      <h2>Import a feature CSV</h2>
      <p>Use an export from <a href="#Collect blink data">Collect blink data</a>. Keep a consistent anonymous code for each participant across files. CSVs under 2 MB persist automatically in the configured database (SQLite or Neon PostgreSQL).</p>
      <label>Dataset name<input required maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label>
      <label>Feature CSV<input type="file" required accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] || null)}/></label>
      <label><input type="checkbox" checked={consent} required onChange={e=>setConsent(e.target.checked)}/> I have authorization to import these participant measurements for training.</label>
      <button className="primary" disabled={busy}>{busy ? "Validating…" : "Validate and import"}</button>
      <p role="status">{message}</p>
    </form>
    <section className="card"><h2>Dataset library</h2>
      {!library.datasets.length && <p>No authorized datasets have been imported.</p>}
      {library.datasets.map(d => <details key={d.id}><summary>{d.name} · {d.events} events · {d.participants} participants</summary>
        <p>Imported {new Date(d.imported).toLocaleString()}</p>
        <p>{Object.entries(d.classes).map(([name, count])=>name + " " + count).join(" · ")}</p>
        <p>Complete features: {d.features.join(", ")}</p>
      </details>)}
    </section>
  </>;
}

function Training({library, refresh}: PanelProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [algorithm, setAlgorithm] = useState("");
  const [split, setSplit] = useState(20);
  const [estimators, setEstimators] = useState(100);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(false);
  const hasEnsemble = !algorithm || ["Random Forest", "Gradient Boosting", "XGBoost"].includes(algorithm);
  const config = {datasets:selected, algorithm:algorithm || null, test_percent:split, estimators};
  async function run(e: FormEvent) {
    e.preventDefault(); setBusy(true); setCompleted(false); setMessage("Training and evaluating by participant…");
    try {
      const result = await api(endpoint + "/train", config);
      setMessage("Evaluated " + result.selected + " · " + result.version + "."); setCompleted(true); refresh();
    } catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(JSON.stringify(config, null, 2)); setMessage("Configuration copied."); }
    catch { setMessage("Clipboard access is unavailable."); }
  }
  return <form className="card form" onSubmit={run}>
    <h2>Training configuration</h2>
    <fieldset disabled={busy}><legend>Authorized datasets</legend>
      {!library.datasets.length && <p><a href="#Dataset management">Import a feature CSV</a> to train a classifier.</p>}
      {library.datasets.map(d=><label key={d.id}><input type="checkbox" checked={selected.includes(d.id)} onChange={e=>setSelected(e.target.checked ? [...selected,d.id] : selected.filter(v=>v!==d.id))}/> {d.name} · {d.events} events</label>)}
    </fieldset>
    <label>Algorithm<select value={algorithm} onChange={e=>setAlgorithm(e.target.value)} disabled={busy}>
      <option value="">Compare all available algorithms</option>{library.algorithms.map(a=><option key={a}>{a}</option>)}
    </select></label>
    {!library.algorithms.includes("XGBoost") && <small>XGBoost is available after installing its optional Python package.</small>}
    <label>Development / test participants<select value={split} onChange={e=>setSplit(Number(e.target.value))} disabled={busy}>
      {[10,20,30].map(n=><option key={n} value={n}>{100-n}% / {n}%</option>)}
    </select></label>
    {hasEnsemble && <label>Number of estimators<input required type="number" min={1} max={500} step={1} value={estimators || ""} onChange={e=>setEstimators(Number(e.target.value))} disabled={busy}/></label>}
    <p>Training requires natural, short and long examples and enough participants to hold out each evaluation group. Review the resulting metrics before activation. Portable models (&le; 1.5 MB) persist in PostgreSQL on cloud deployments; for heavy experiments, run <code>notebooks/05_Model_Training.ipynb</code>–<code>08</code> locally or on Kaggle.</p>
    <div className="buttons"><button className="primary" disabled={busy || library.training || !selected.length}>Train and evaluate</button>
      <button type="button" onClick={copy}>Copy configuration</button>
      {library.training && !busy && <button type="button" onClick={refresh}>Check running training</button>}</div>
    <p role="status">{message || (library.training ? "Another training run is in progress." : "")}</p>
    {completed && <a href="#Model management">Review evaluation</a>}
  </form>;
}

function Evaluation({report}: {report: Report}) {
  const held = report.held_out?.[report.selected];
  const baseline = report.held_out?.["Calibrated rules"];
  return <section className="card"><h2>{report.selected}</h2>
    <p>{report.version} · {report.events} events from {report.participants} participants</p>
    {held ? <>
      <h3>Held-out evaluation</h3>
      <p>{report.test_events} events · {report.test_participants} test participants · {percent(held.accuracy)} accuracy · {percent(held.macro_f1)} macro F1</p>
      {baseline && <p>Timing-rule baseline on the same participants: {percent(baseline.accuracy)} accuracy · {percent(baseline.macro_f1)} macro F1</p>}
      {report.mean_single_event_inference_ms != null && <p>Mean inference time: {report.mean_single_event_inference_ms.toFixed(2)} ms per blink</p>}
      <div style={{overflowX:"auto"}}><table><caption>Classification scores on held-out events</caption><thead><tr><th>Class</th><th>Precision</th><th>Recall</th><th>F1</th><th>Events</th></tr></thead>
        <tbody>{report.labels.map(label=>{const m=held.per_class[label];return <tr key={label}><th scope="row">{label}</th><td>{percent(m.precision)}</td><td>{percent(m.recall)}</td><td>{percent(m["f1-score"])}</td><td>{m.support}</td></tr>;})}</tbody></table></div>
      <div style={{overflowX:"auto"}}><table><caption>Confusion matrix · actual rows and predicted columns</caption><thead><tr><th>Actual class</th>{held.confusion_labels.map(l=><th key={l}>{l}</th>)}</tr></thead>
        <tbody>{held.confusion.map((r,i)=><tr key={i}><th scope="row">{held.confusion_labels[i]}</th>{r.map((n,j)=><td key={j}>{n}</td>)}</tr>)}</tbody></table></div>
      <p><a href="#Field trial analytics">Field trial analytics</a> measures unintended symbols per tracked idle minute.</p>
    </> : <p>This version has no independent-participant test report.</p>}
    <h3>Development model comparison</h3>
    <table><thead><tr><th>Method</th><th>Accuracy</th><th>Macro F1</th></tr></thead>
      <tbody>{Object.entries(report.models || {}).map(([name,m])=><tr key={name}><th scope="row">{name}</th><td>{m.accuracy == null ? "—" : percent(m.accuracy)}</td><td>{percent(m.macro_f1)}</td></tr>)}</tbody></table>
  </section>;
}

function Models({library, refresh}: PanelProps) {
  const [choice,setChoice] = useState("");
  const [report,setReport] = useState<Report | null>(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const version = choice || library.versions[0]?.version || "";
  useEffect(()=>{
    let current = true;
    setReport(null);
    if (version) api(endpoint + "/versions/" + version).then(r=>{if(current)setReport(r);})
      .catch(e=>{if(current)setMessage(e.message);});
    return ()=>{current=false;};
  },[version]);
  async function activateTarget(target: string | null, prompt: string) {
    if (!window.confirm(prompt)) return;
    setBusy(true);
    try { await api(endpoint+"/activate",{version:target,expected_active:library.active}); setMessage(target ? "Active model updated." : "Switched to calibrated timing rules."); refresh(); }
    catch (err) { setMessage((err as Error).message); refresh(); }
    finally { setBusy(false); }
  }
  return <>
    <section className="card form"><h2>Deployed classifier</h2>
      <p>{library.active || "Calibrated timing rules"}</p>
      {library.versions.length ? <>
        <label>Evaluated version<select value={version} onChange={e=>{setChoice(e.target.value);setMessage("");}}>
          {library.versions.map(v=><option key={v.version} value={v.version}>{v.version} · {v.selected}{v.version===library.active ? " · active" : ""}</option>)}</select></label>
        <div className="buttons">
          <button className="primary" disabled={busy || version === library.active || !report?.held_out?.[report.selected]} onClick={() => activateTarget(version, "Use this evaluated version for new camera sessions with ML enabled?")}>Activate selected version</button>
          {library.active && <button type="button" disabled={busy} onClick={() => activateTarget(null, "Revert to calibrated timing rules for new camera sessions?")}>Use calibrated timing rules</button>}
        </div>
        <small>Select a previously evaluated version to roll back. New camera sessions use the selected version when ML is enabled.</small>
      </> : <p>No trained versions are available. <a href="#Model training">Open model training</a>.</p>}
      <p role="status">{message}</p>
    </section>
    {report && <Evaluation report={report}/>}
  </>;
}



import React, { useEffect, useState } from "react";
import { api } from "./shared";

type PageData<T> = { items: T[]; total: number; page_size: number };
type AccountRow = {
  id: number; email: string; name: string; role: string; active: number; verified: number;
  sessions: number; requested_at: number | null; created_at: number | null;
};
type ConnectionRow = {
  owner: number; carer: number; owner_name: string; carer_name: string;
  accepted: number; allow_messages: number; allow_help: number;
};
type LogRow = { id: number; at: number; event: string };
type Permission = { key: string; label: string; enabled: boolean };
type Operation = (route: string, data: unknown, confirmation?: string) => Promise<boolean>;
type Controls = { revision: number; busy: boolean; run: Operation };

type ResourceState<T> = {route: string; revision: number; data?: T; error?: string};

export function useResource<T>(route: string, revision: number): {data?: T; error?: string} {
  const [state, setState] = useState<ResourceState<T>>();
  useEffect(() => {
    let current = true;
    api(route).then(
      (data: T) => { if (current) setState({route, revision, data}); },
      (error: Error) => { if (current) setState({route, revision, error: error.message}); },
    );
    return () => { current = false; };
  }, [route, revision]);
  return state?.route === route && state.revision === revision ? state : {};
}

function Pages({ index, total, size, move }: {
  index: number; total: number; size: number; move: (n: number) => void;
}) {
  if (total <= size && index === 1) return null;
  return <div className="buttons">
    <button disabled={index === 1} onClick={() => move(index - 1)}>Previous</button>
    <span>Page {index} of {Math.max(1, Math.ceil(total / size))}</span>
    <button disabled={index * size >= total} onClick={() => move(index + 1)}>Next</button>
  </div>;
}

export function Pending({error}: {error?: string}) {
  return <p role={error ? "alert" : "status"}>{error || "Loading…"}</p>;
}

function Accounts({ role, revision, busy, run }: Controls & {role: "user" | "caregiver" | "all"}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const sessionsOnly = role === "all";
  const query = new URLSearchParams({role, page: String(page), search, sessions_only: String(sessionsOnly)});
  const { data, error } = useResource<PageData<AccountRow>>("admin/accounts?" + query, revision);
  const heading = sessionsOnly ? "Accounts with active sessions" : role === "user" ? "Registered users" : "Registered caregivers";
  return <section className="card">
    <h2>{heading}</h2>
    <label>Search accounts
      <input type="search" value={search} maxLength={150}
        onChange={e => {setSearch(e.target.value); setPage(1);}} placeholder="Name or email" />
    </label>
    {!data ? <Pending error={error}/> : <>
      <p>{data.total} {data.total === 1 ? "account" : "accounts"}</p>
      {data.items.map(a => {
        const update = (action: string, confirm?: string) => run("admin/accounts/" + a.id,
          {action, authorized_at: a.requested_at}, confirm);
        return <article className="item" key={a.id}>
          <div>
            <b>{a.name}</b>
            <small>{a.email} · {a.role} · {a.active ? "Active" : "Suspended"} · {a.verified ? "Verified" : "Verification pending"}</small>
            <small>{a.sessions} active {a.sessions === 1 ? "session" : "sessions"}{a.created_at ? " · Registered " + new Date(a.created_at * 1000).toLocaleDateString() : ""}</small>
            {a.requested_at && <small>Owner authorized deletion on {new Date(a.requested_at * 1000).toLocaleString()}.</small>}
          </div>
          <div className="buttons">
            {sessionsOnly ? <button disabled={busy} onClick={() => update("revoke-sessions",
              "End every active session for " + a.email + "?")}>Revoke sessions</button> : <>
              <button disabled={busy} onClick={() => update(a.active ? "suspend" : "activate",
                a.active ? "Suspend " + a.email + " and end their sessions?" : undefined)}>{a.active ? "Suspend" : "Activate"}</button>
              {!a.verified && <button disabled={busy || !a.active} onClick={() => update("verify")}>Send verification code</button>}
              <button disabled={busy || !a.active} onClick={() => update("recover",
                "Issue a password recovery code for " + a.email + "?")}>Send recovery code</button>
              {a.requested_at && <button disabled={busy} onClick={() => update("delete",
                "Permanently delete " + a.email + " and its private records under the owner's authorization?")}>Process authorized deletion</button>}
            </>}
          </div>
        </article>;
      })}
      <Pages index={page} total={data.total} size={data.page_size} move={setPage}/>
    </>}
  </section>;
}

function Connections({ revision, run, busy }: Controls) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const {data, error} = useResource<{items: ConnectionRow[]}>("admin/connections", revision);
  const shown = data?.items.filter(c =>
    (filter === "all" || Boolean(c.accepted) === (filter === "accepted")) &&
    (c.owner_name + " " + c.carer_name).toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="card">
    <h2>Caregiver connections</h2>
    <label>Search people<input type="search" value={search} onChange={e => setSearch(e.target.value)}/></label>
    <label>Invitation status<select value={filter} onChange={e => setFilter(e.target.value)}>
      <option value="all">All invitations</option><option value="pending">Pending</option>
      <option value="accepted">Accepted</option></select></label>
    {!shown ? <Pending error={error}/> : shown.length === 0 ? <p>No matching connections.</p> :
      shown.map(c => <article className="item" key={c.owner + "-" + c.carer}>
        <div><b>{c.owner_name} → {c.carer_name}</b>
          <small>User #{c.owner} · Caregiver #{c.carer} · {c.accepted ? "Accepted" : "Pending"}</small>
          <small>Message sharing {c.allow_messages ? "allowed" : "off"} · Assistance requests {c.allow_help ? "allowed" : "off"}</small>
        </div>
        <button disabled={busy} onClick={() => run("admin/connections/" + c.owner + "/" + c.carer + "/revoke", {},
          "Revoke this connection and remove its shared deliveries?")}>Revoke connection</button>
      </article>)}
  </section>;
}

const roleRows = [
  ["Manage accounts, training, settings and backups", "Manage", "—", "—"],
  ["Compose messages", "Demo", "Own studio", "Demo"],
  ["Camera input", "Local demo", "Own device", "Local demo"],
  ["Read personal messages", "—", "Own history", "Explicitly shared deliveries"],
  ["Receive assistance requests", "—", "—", "Authorized connections"],
  ["Edit personal settings", "Own", "Own", "Own"],
];

function Permissions({revision, busy, run}: Controls) {
  const {data, error} = useResource<{items: Permission[]}>("admin/access-policy", revision);
  return <>
    <section className="card"><h2>Role permissions</h2>
      <div style={{overflowX:"auto"}}><table>
        <thead><tr>{["Operation","Administrator","User","Caregiver"].map(value => <th key={value} scope="col">{value}</th>)}</tr></thead>
        <tbody>{roleRows.map(([op, ...roles]) => <tr key={op}><th scope="row">{op}</th>
          {roles.map((text,i) => <td key={i}>{text}</td>)}</tr>)}</tbody>
      </table></div>
    </section>
    <section className="card"><h2>Caregiver collaboration permissions</h2>
      <p>These settings apply to new actions across all accounts. Each connection still requires its owner's permission.</p>
      {!data ? <Pending error={error}/> : data.items.map(rule => <label key={rule.key}>
        <input type="checkbox" checked={rule.enabled} disabled={busy} onChange={e => run(
          "admin/access-policy/" + rule.key, {enabled: e.target.checked})}/> {rule.label}
      </label>)}
    </section>
  </>;
}

function Security(props: Controls) {
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const {data, error} = useResource<PageData<LogRow> & {failed_24h: number}>(
    "admin/security-log?failed_only=" + failed + "&page=" + page, props.revision);
  return <>
    <section className="card"><h2>Audit trail</h2>
      <label><input type="checkbox" checked={failed} onChange={e => {setFailed(e.target.checked); setPage(1);}}/> Failed sign-ins only</label>
      {!data ? <Pending error={error}/> : <>
        <p>{data.failed_24h} failed sign-ins in the last 24 hours</p>
        {data.items.length === 0 && <p>No matching events.</p>}
        {data.items.map(item => <div className="item" key={item.id}>
          <div>{item.event}<small>{new Date(item.at * 1000).toLocaleString()}</small></div></div>)}
        <Pages index={page} total={data.total} size={data.page_size} move={setPage}/>
      </>}
    </section>
    <Accounts {...props} role="all"/>
  </>;
}

export function AdminAccounts({page, refresh}: {page: string; refresh?: () => Promise<void>}) {
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const run: Operation = async (route, data, confirmation) => {
    if (busy || (confirmation && !window.confirm(confirmation))) return false;
    setBusy(true);
    try {
      const change = await api(route, data);
      setMessage(change.notice);
      await refresh?.();
      return true;
    } catch(error) {
      setMessage((error as Error).message);
      return false;
    } finally {
      setBusy(false);
      setRevision(n => n + 1);
    }
  };
  const controls = {revision, busy, run};
  return <>
    {message && <p role="status">{message}</p>}
    {page === "Security & audit logs" ? <Security {...controls}/> :
      page === "Roles & permissions" ? <Permissions {...controls}/> :
      page === "Connection management" ? <Connections {...controls}/> :
      <Accounts key={page} role={page === "Caregiver management" ? "caregiver" : "user"} {...controls}/>}
  </>;
}

export function DeletionConsent() {
  const [revision, setRevision] = useState(0);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const {data, error} = useResource<{requested_at: number | null}>("account/deletion-request", revision);
  async function update(authorize: boolean) {
    if (busy || (authorize && !window.confirm("Authorize an administrator to permanently delete your account and its private records?"))) return;
    setBusy(true);
    try {
      const result = await api("account/deletion-request", {authorize, email});
      setMessage(result.notice); setEmail(""); setRevision(n => n + 1);
    } catch (reason) {
      setMessage((reason as Error).message);
    } finally {setBusy(false);}
  }
  return <section className="card"><h2>Administrator-assisted deletion</h2>
    {!data ? <Pending error={error}/> : data.requested_at ? <>
      <p>You authorized account deletion on {new Date(data.requested_at * 1000).toLocaleString()}.</p>
      <button type="button" disabled={busy} onClick={() => update(false)}>Withdraw deletion request</button>
    </> : <>
      <p>You can authorize an administrator to delete this account. You may withdraw the request while it is pending.</p>
      <label>Confirm your account email<input value={email} type="email" onChange={e => setEmail(e.target.value)}/></label>
      <button type="button" disabled={busy || !email.trim()} onClick={() => update(true)}>Authorize account deletion</button>
    </>}
    {message && <p role="status">{message}</p>}
  </section>;
}

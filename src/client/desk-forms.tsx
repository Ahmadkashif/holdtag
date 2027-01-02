"use client";
import { useState } from "react";
import { COLUMNS, type Column, guess, readRows, table } from "@/engine/placements";
import { problems } from "@/engine/check";
import type { Note } from "@/engine/read";
import type { Band, Who } from "@/engine/types";
import { ANSWERS } from "@/product/answers";
import { many, money } from "@/product/words";
import { Field, Form } from "./form";
import { send } from "./send";
const reload = () => window.location.reload();
export function save(text: string, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

export function AgencyForm({ now }: { now: { sender: string; full_name: string; phone: string; email: string; address: string; wording: string } | null }) {
  const [sender, setSender] = useState(now?.sender ?? "");
  return <Form button="Save agency details" action={async (v) => { await send("/api/agency", { sender: v.sender, fullName: v.fullName, phone: v.phone, email: v.email, address: v.address, wording: v.wording }, "PUT"); return "Saved."; }}>
    <div className="two"><Field label="Name shown before the patient is checked" name="sender" value={sender} onChange={(e) => setSender(e.target.value)} maxLength={80} hint="Anyone who opens the link sees this name, also a relative or a wrong number. Choose one that doesn't mention debt, bills or collection." />
      <Field label="Full name of the agency" name="fullName" defaultValue={now?.full_name} maxLength={120} hint="Shown once the date of birth matches." /><Field label="Phone" name="phone" type="tel" defaultValue={now?.phone} maxLength={40} /><Field label="Email" name="email" type="email" defaultValue={now?.email} required={false} /></div>
    <figure className="first-look" aria-labelledby="first-look"><figcaption id="first-look">What they see first</figcaption><p><b>A message for you from {sender.trim() || "..."}</b></p><p>It is private. Give your date of birth to open it.</p></figure>
    <Field label="Mailing address" name="address" defaultValue={now?.address} required={false} maxLength={300} />
    <p data-part="field"><label htmlFor="wording">Your own notice to patients</label><textarea id="wording" name="wording" rows={5} required minLength={20} maxLength={4000} defaultValue={now?.wording} aria-describedby="wording-hint" /><small id="wording-hint">Ask your lawyer for this text. Federal and state debt collection rules say what it must hold, and we don&apos;t write it for you.</small></p></Form>;
}

type H = { id?: string; name?: string; state?: string; nonprofit?: number; phone?: string; email?: string; address?: string; papers?: string };
export function HospitalForm({ now = {}, states }: { now?: H; states: [string, string][] }) {
  return <Form button={now.id ? "Save hospital" : "Add hospital"} action={async (v) => {
    const { hospital } = await send<{ hospital: { id: string } }>(now.id ? `/api/hospitals/${now.id}` : "/api/hospitals", { name: v.name, state: v.state, nonprofit: v.nonprofit === "yes", phone: v.phone, email: v.email, address: v.address, papers: v.papers }, now.id ? "PATCH" : "POST");
    if (now.id) return "Saved."; window.location.assign(`/app/hospitals/${hospital.id}`);
  }}>
    <div className="two"><Field label="Hospital's name" name="name" defaultValue={now.name} maxLength={160} hint="As it is written in your placement files." />
      <p data-part="field"><label htmlFor="h-state">State</label><select id="h-state" name="state" defaultValue={now.state ?? ""} required><option value="">Choose</option>{states.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select><small>Alaska and Hawaii have their own poverty guidelines.</small></p>
      <p data-part="field"><label htmlFor="h-non">Is it a non-profit hospital?</label><select id="h-non" name="nonprofit" defaultValue={now.nonprofit === 0 ? "no" : "yes"}><option value="yes">Yes, the federal rule applies</option><option value="no">No</option></select></p>
      <Field label="Assistance office phone" name="phone" type="tel" defaultValue={now.phone} required={false} maxLength={40} /><Field label="Assistance office email" name="email" type="email" defaultValue={now.email} required={false} /><Field label="Where applications go" name="address" defaultValue={now.address} required={false} maxLength={300} /></div>
    <p data-part="field"><label htmlFor="h-papers">Papers the patient must add</label><textarea id="h-papers" name="papers" rows={3} maxLength={1000} defaultValue={now.papers} /><small>Such as pay stubs or a tax return. We show this to the patient.</small></p></Form>;
}

export function FileForm({ path, label, button }: { path: string; label: string; button: string }) { return <Form button={button} action={async (_, f) => { await send(path, new FormData(f)); reload(); }}><Field label={label} name="file" type="file" accept="application/pdf" /></Form>; }

const WHO: Record<Who, string> = { all: "Every patient", uninsured: "No insurance", insured: "Has insurance" };
/** The lines a person checks against the policy. Nothing is used until they press Approve. */
export function BandsForm({ id, first, days, quotes, notes = [], states }: { notes?: Note[]; /** Given when the hospital has no state yet. */ states?: [string, string][]; id: string; first: Band[]; days: number; quotes: { upTo: number; off: number; quote: string; page: number }[] }) {
  const [rows, setRows] = useState<(Omit<Band, "upTo" | "off"> & { upTo: string; off: string; key: number })[]>(() => (first.length ? first : [{ upTo: 200, off: 100, who: "all" as Who }]).map((b, key) => ({ who: b.who, upTo: first.length ? String(b.upTo) : "", off: first.length ? String(b.off) : "", key })));
  const set = (key: number, x: object) => setRows((r) => r.map((b) => (b.key === key ? { ...b, ...x } : b)));
  const bands = rows.map((r) => ({ upTo: +r.upTo, off: +r.off, who: r.who })), wrong = bands.every((b) => b.upTo && b.off) ? problems(bands) : [];
  return <Form className="bands" button="Approve these lines" action={async (v) => { await send(`/api/hospitals/${id}/policy`, { bands, windowDays: +v.days!, looked: notes.map((n) => n.id).filter((n) => v[`n-${n}`] === "on"), state: v.state ?? "" }, "PUT"); reload(); }}>
    <ol>{rows.map((r, i) => { const q = quotes.find((x) => String(x.upTo) === r.upTo && String(x.off) === r.off); return <li key={r.key}>
      <p data-part="field"><label htmlFor={`u${r.key}`}>Income up to, % of poverty line</label><input id={`u${r.key}`} type="number" min={1} max={1000} step="any" required value={r.upTo} onChange={(e) => set(r.key, { upTo: e.target.value })} /></p>
      <p data-part="field"><label htmlFor={`o${r.key}`}>Taken off, %</label><input id={`o${r.key}`} type="number" min={1} max={100} step="any" required value={r.off} onChange={(e) => set(r.key, { off: e.target.value })} /></p>
      <p data-part="field"><label htmlFor={`w${r.key}`}>For</label><select id={`w${r.key}`} value={r.who} onChange={(e) => set(r.key, { who: e.target.value })}>{Object.entries(WHO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p>
      <button type="button" className="second" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label={`Remove line ${i + 1}`}>Remove</button>{q && <blockquote>{q.quote}<cite>Page {q.page}</cite></blockquote>}</li>; })}</ol>
    <p><button type="button" className="second" onClick={() => setRows([...rows, { upTo: "", off: "", who: "all", key: Math.max(-1, ...rows.map((r) => r.key)) + 1 }])}>Add a line</button></p>
    <Field label="Days to apply, from the first bill" name="days" type="number" min={30} max={3650} defaultValue={days} hint="At least 240 for a non-profit hospital." />
    {states && <p data-part="field"><label htmlFor="b-state">Hospital&apos;s state</label><select id="b-state" name="state" required defaultValue=""><option value="">Choose</option>{states.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select><small>Alaska and Hawaii have their own poverty guidelines.</small></p>}
    {notes.length > 0 && <fieldset className="notes"><legend>What these lines leave out</legend><p>Look each one up in the policy, and tick it when you know what it means for your patients.</p><ul>{notes.map((n) => <li key={n.id}><label className="tick"><input type="checkbox" name={`n-${n.id}`} required /> {n.say}</label>{n.quote && <blockquote>{n.quote}{n.page && <cite>Page {n.page}</cite>}</blockquote>}</li>)}</ul></fieldset>}
    <p><label className="tick"><input type="checkbox" required /> I checked each line against the policy, and each percentage is what is taken off, not what the patient pays.</label></p>
    {wrong.length > 0 && <p className="flag">{wrong.join(" ")}</p>}</Form>;
}
export function MapForm({ id, fields, map }: { id: string; fields: string[]; map: Record<string, string> }) {
  return <Form button="Save the match" action={async (v) => { await send(`/api/hospitals/${id}/form`, Object.fromEntries(Object.entries(v).filter(([, s]) => s)), "PUT"); return "Saved."; }}><div className="two">{fields.map((f, i) => <p data-part="field" key={f}><label htmlFor={`m${i}`}>{f}</label><select id={`m${i}`} name={f} defaultValue={map[f] ?? ""}><option value="">Leave empty</option>{Object.entries(ANSWERS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p>)}</div></Form>;
}

/** Reads the file here in the browser, shows what it found, and lets the person change the columns before anything is added. */
export function ImportForm({ hospitals, today }: { hospitals: [string, string][]; today: string }) {
  const [file, setFile] = useState<{ name: string; text: string; rows: string[][] } | null>(null), [map, setMap] = useState<Partial<Record<Column, number>>>({}), [one, setOne] = useState(""), [out, setOut] = useState<{ added: number; twice: number; bad: { line: number; what: string }[]; hospitals: string[] } | null>(null), [say, setSay] = useState("");
  const open = async (f?: File) => { setOut(null); setSay(""); if (!f) return setFile(null); if (f.size > 4e6) return setSay("That file is over 4 MB. Split it in two."); const text = await f.text(), rows = table(text); if (rows.length < 2 || text.includes("\u0000")) return setSay("That is not a list we can read. Save it as CSV and try again."); setFile({ name: f.name, text, rows }); setMap(guess(rows[0]!)); };
  const seen = file && readRows(file.rows, map, today), need = (Object.keys(COLUMNS) as Column[]).filter((c) => COLUMNS[c].need && map[c] === undefined), lost = !one && map.hospital === undefined;
  if (out) return <div className="card"><h2>{many(out.added, "account")} added</h2>{out.hospitals.length > 0 && <p>New hospitals: {out.hospitals.join(", ")}. Add and approve their policies next, so their patients can be asked.</p>}{out.twice > 0 && <p>{many(out.twice, "account")} left out, because they are already here.</p>}{out.bad.length > 0 && <details open><summary>{many(out.bad.length, "line")} could not be added</summary><ul>{out.bad.slice(0, 50).map((b) => <li key={`${b.line}${b.what}`}>Line {b.line}: {b.what}</li>)}</ul></details>}<p className="go"><a className="button" href="/app">See the accounts</a>{out.hospitals.length > 0 && <a href="/app/hospitals">Go to hospitals</a>}</p></div>;
  return <div className="card"><p data-part="field"><label htmlFor="csv">Placement file (CSV)</label><input id="csv" type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" onChange={(e) => open(e.target.files?.[0])} /><small>The first line must hold the column names. Export it from your collection system or spreadsheet.</small></p><p role="alert">{say}</p>
    {file && seen && <Form button={`Add ${many(seen.good.length, "account")}`} action={async () => { if (need.length) throw new Error(`Choose the column for: ${need.map((c) => COLUMNS[c].label.toLowerCase()).join(", ")}.`); if (lost) throw new Error("Choose the hospital, or the column that names it."); setOut(await send("/api/batches", { name: file.name, text: file.text, map, hospitalId: one || undefined })); }}>
      <h2>Which column is which?</h2><div className="three">{(Object.keys(COLUMNS) as Column[]).map((c) => <p data-part="field" key={c}><label htmlFor={`c-${c}`}>{COLUMNS[c].label}{COLUMNS[c].need ? "" : " (if you have it)"}</label><select id={`c-${c}`} value={map[c] ?? ""} onChange={(e) => setMap({ ...map, [c]: e.target.value === "" ? undefined : +e.target.value })}><option value="">Not in the file</option>{file.rows[0]!.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}</select></p>)}
        {map.hospital === undefined && <p data-part="field"><label htmlFor="c-one">All accounts are from</label><select id="c-one" value={one} onChange={(e) => setOne(e.target.value)}><option value="">Choose a hospital</option>{hospitals.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></p>}</div>
      {seen.good.length > 0 && <div className="wide" tabIndex={0} role="region" aria-label="First accounts"><table><caption>The first accounts, as we read them</caption><thead><tr><th>Account</th><th>Patient</th><th>Born</th><th>Balance</th><th>First bill</th><th>Hospital</th></tr></thead><tbody>{seen.good.slice(0, 4).map((r) => <tr key={r.ref}><td>{r.ref}</td><td>{r.patient}</td><td>{r.born}</td><td>{money(r.balanceCents)}</td><td>{r.firstBill ?? "Not given"}</td><td>{r.hospital || "Chosen above"}</td></tr>)}</tbody></table></div>}
      {seen.bad.length > 0 && <details><summary>{many(seen.bad.length, "line")} can&apos;t be added</summary><ul>{seen.bad.slice(0, 50).map((b) => <li key={`${b.line}${b.what}`}>Line {b.line}: {b.what}</li>)}</ul></details>}</Form>}</div>;
}
export function LinksButton({ n, today }: { n: number; today: string }) {
  const [say, setSay] = useState(""), [busy, setBusy] = useState(false);
  return <span data-part="do"><button type="button" className="button" disabled={busy} onClick={async () => { setBusy(true); try { const o = await send<{ count: number; csv: string }>("/api/accounts"); save(o.csv, `Links ${today}.csv`); setSay(`${many(o.count, "link")} made. The file is in your downloads. Send them, then record the day.`); setTimeout(reload, 1800); } catch (e) { setSay((e as Error).message); setBusy(false); } }}>Make {n > 500 ? "500 links" : many(n, "link")}</button><span role="status">{say}</span></span>;
}
/** Making links asks nobody. This records the day they went out. */
export function LinksSent({ n, today }: { n: number; today: string }) {
  return <Form className="sentday" button={`I sent ${n === 1 ? "this link" : `these ${n} links`}`} action={async (v) => { await send("/api/accounts", { do: "asked", on: v.on }, "PATCH"); reload(); }}><Field label="Day you sent them" name="on" type="date" defaultValue={today} max={today} /></Form>;
}
export function RemoveFile({ id, name }: { id: string; name: string }) {
  const [ask, setAsk] = useState(""), [busy, setBusy] = useState(false);
  const go = async (sure: boolean) => { setBusy(true); try { await send(`/api/batches/${id}${sure ? "?sure=1" : ""}`, {}, "DELETE"); reload(); } catch (e) { setAsk((e as Error).message); } setBusy(false); };
  return <span data-part="do">{ask ? <span role="group" aria-label={`Delete ${name}`}>{ask} <button type="button" disabled={busy} onClick={() => go(ask.startsWith("Delete") ? false : true)}>Yes, delete</button> <button type="button" autoFocus onClick={() => setAsk("")}>Keep it</button></span> : <button type="button" onClick={() => setAsk(`Delete ${name} and its accounts?`)}>Delete</button>}</span>;
}

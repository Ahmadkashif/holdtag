import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { BandsForm, FileForm, HospitalForm, MapForm } from "@/client/desk-forms";
import { line } from "@/engine/data/poverty";
import { states } from "@/engine/data/states";
import { leftOut, sorted } from "@/product/accounts";
import { askOwner, canDelete } from "@/product/finished";
import { HOSPITAL, pastPapers } from "@/product/kept";
import type { Band } from "@/engine/types";
import { formFields } from "@/product/fill";
import { bandsOf, formOf, lookedOf, notesOf, placeOf, readingOf } from "@/product/hospitals";
import { tally } from "@/product/papers";
import type { HospitalRow } from "@/product/types";
import { dollars, many, niceDate, offWords } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
export const metadata: Metadata = { title: "Hospital" };
export default async function Page({ params }: PageProps<"/app/hospitals/[id]">) {
  const ws = await pageWorkspace(), h = ws.data.find<HospitalRow>("hospital", (await params).id); if (!h) notFound();
  const r = readingOf(h), bands = bandsOf(h), form = formOf(ws, h), fields = form ? (await formFields(form.bytes)).fields : [], rows = sorted(ws).filter((x) => x.hospital_id === h.id), t = tally(rows), place = placeOf(h), past = pastPapers(ws, h.id), notes = notesOf(h), left = leftOut(ws).filter((l) => l.hospital_id === h.id), toState = h.state ? undefined : Object.entries(states);
  return <><p className="crumb"><Link href="/app/hospitals">Hospitals</Link></p><div className="head"><h1>{h.name}</h1>{rows.length > 0 && <p className="acts"><a className="button" href={`/api/hospitals/${h.id}/report`} download>Report for the hospital</a><a href={`/api/hospitals/${h.id}/report?as=csv`} download>As a spreadsheet</a></p>}</div>
    {rows.length > 0 && <p>{many(rows.length, "account")}. {rows.filter((x) => !x.asked_on && ["ask", "linked", "fix", "wrong"].includes(x.box)).length} not asked yet, {t.send + t.waiting} on hold, {t.free} with nothing owed.</p>}{left.length > 0 && <p>{many(left.length, "line")} of your files {left.length === 1 ? "was" : "were"} left out. <Link href="/app/files">See why</Link></p>}
    <div className="work"><div>
      <section aria-labelledby="policy" className="card"><h2 id="policy">Its policy</h2>
        {h.approved_at && <><p>Approved by {h.approved_by}, {niceDate(dayOf(ws, h.approved_at))}. Patients can apply for {h.window_days} days from the first bill.</p><div className="wide" tabIndex={0} role="region" aria-label="Yearly income limits"><table><caption><span>Yearly income limits for households of 1 to 5</span></caption><thead><tr><th>Line</th>{[1, 2, 3, 4, 5].map((n) => <th key={n}>{n}</th>)}</tr></thead><tbody>{bands.map((b) => <tr key={`${b.upTo}${b.who}${b.off}`}><th scope="row">{offWords(b.off)}, up to {b.upTo}%{b.who !== "all" && ` (${b.who})`}</th>{[1, 2, 3, 4, 5].map((n) => <td key={n}>{dollars(Math.floor((line(n, place) * b.upTo) / 100))}</td>)}</tr>)}</tbody></table></div></>}
        {h.approved_at && !h.state && <p className="flag">This hospital has no state, so its policy isn't used. Choose the state under Details.</p>}
        {h.policy_file && <p><a href={`/api/files/${h.policy_file}`} download>Open the policy file</a></p>}
        {h.policy_file && !h.approved_at && (r?.bands.length ? <p className="strip">We found {many(r.bands.length, "line")}. Open the policy and compare each one. On policies it had not seen, our reader got the whole table right about half the time.</p> : <p className="strip">{r ? "We could not find the income lines in this file." : "We could not read this file. It may be a scan or have a password."} Type them in from the policy.</p>)}
        {h.policy_file && <p>We read only the income lines and the days to apply. Anything else that the policy asks for, look up yourself.</p>}
        {r && !r.notes && <p className="strip">This file was read before we listed what our lines leave out. Add it again to see that.</p>}
        {h.approved_at && notes.length > 0 && <details open={notes.some((n) => n.kind === "clash")}><summary>{many(notes.length, "point")} that the lines leave out</summary><ul>{notes.map((n) => <li key={n.id}>{n.say}{n.quote && <blockquote>{n.quote}{n.page && <cite>Page {n.page}</cite>}</blockquote>}</li>)}</ul><p className="quiet">{h.approved_by} ticked each one when approving.</p></details>}
        {h.approved_at ? <details><summary>Change the lines</summary><BandsForm id={h.id} first={bands} days={h.window_days} quotes={r?.bands ?? []} notes={notes.filter((n) => !lookedOf(h).includes(n.id))} states={toState} /></details> : <BandsForm key={h.policy_file} id={h.id} first={bands.length && !r?.bands.length ? bands : (r?.bands ?? []).map(({ upTo, off, who }) => ({ upTo, off, who }))} days={h.window_days} quotes={r?.bands ?? []} notes={notes} states={toState} />}
        <details open={!h.policy_file}><summary>{h.policy_file ? "Replace the policy file" : "Add the policy file and let us find the lines"}</summary><FileForm path={`/api/hospitals/${h.id}/policy`} label="Policy (PDF)" button="Read the policy" /></details></section>
      {past.length > 0 && <section aria-labelledby="past" className="card"><h2 id="past">Papers it had before</h2>{past.map((p) => <details key={p.id}><summary>{p.kind === "form" ? "Application form" : `Policy approved by ${p.approved_by}, ${niceDate(dayOf(ws, p.approved_at!))}`}</summary><p>Changed by {p.by_name}, {niceDate(dayOf(ws, p.created_at))}.</p>{p.bands && <ul>{(JSON.parse(p.bands) as Band[]).map((b) => <li key={`${b.upTo}${b.who}${b.off}`}>{offWords(b.off)}, up to {b.upTo}%{b.who !== "all" && ` (${b.who})`}</li>)}<li>Applications taken for {p.window_days} days</li></ul>}{p.file_id && <p><a href={`/api/files/${p.file_id}`} download>Open the file</a></p>}</details>)}</section>}
    </div><div>
      <section aria-labelledby="form" className="card"><h2 id="form">Its application form</h2>{form ? <><p>{fields.length ? `${many(fields.length, "box", "boxes")} can be filled. We type the answers in, and the patient signs.` : "This form has no boxes to type in, so we can't fill it. Send our own sheet with it."}</p>{fields.length > 0 && <details><summary>Which box takes which answer</summary><MapForm id={h.id} fields={fields} map={form.map} /></details>}<Do path={`/api/hospitals/${h.id}/form`} method="DELETE" confirm="Remove this form?">Remove the form</Do></> : <><p>If the hospital has its own form as a PDF, add it and we fill it in. Without one, we make a clear one-page application.</p><FileForm path={`/api/hospitals/${h.id}/form`} label="Application form (PDF)" button="Add the form" /></>}</section>
      <section aria-labelledby="det" className="card"><h2 id="det">Details</h2><HospitalForm now={h} states={Object.entries(states)} />{rows.length === 0 && (canDelete(ws, h) ? <Do path={`/api/hospitals/${h.id}`} method="DELETE" confirm={past.length ? `Delete ${h.name} and its earlier papers?` : `Delete ${h.name}?`} then="/app/hospitals">Delete hospital</Do> : <p>{HOSPITAL} {askOwner(ws)}</p>)}</section>
    </div></div></>;
}

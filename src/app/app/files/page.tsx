import type { Metadata } from "next";
import { ImportForm, RemoveFile } from "@/client/desk-forms";
import { batchDone, leftOut } from "@/product/accounts";
import { askOwner, canDelete } from "@/product/finished";
import { FILE } from "@/product/kept";
import { listHospitals } from "@/product/hospitals";
import type { BatchRow } from "@/product/types";
import { many, niceDate } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf, today } from "@/server/zone";
export const metadata: Metadata = { title: "Placement files" };
export default async function Page() {
  const ws = await pageWorkspace(), files = ws.data.list<BatchRow>("batch", { desc: true }), left = leftOut(ws);
  return <><h1>Placement files</h1><p>Add the list of accounts a hospital has sent you. Each account goes straight into the right pile.</p><ImportForm today={today(ws)} hospitals={listHospitals(ws).map((h) => [h.id, h.name])} />
    <section aria-labelledby="old"><h2 id="old">Files you have added</h2>{files.length ? <ul className="plainrows">{files.map((f) => { const lost = left.filter((l) => l.batch_id === f.id); return <li key={f.id}><div><b>{f.name}</b><br />{many(f.accounts, "account")}, {niceDate(dayOf(ws, f.created_at))}{lost.length > 0 && <details><summary>{many(lost.length, "line")} left out</summary><p>Nobody was asked about these. Put them right in your own file and add it again. Accounts that are already here are skipped.</p><ul>{lost.map((l) => <li key={l.id}>Line {l.line}: {l.what}{l.hospital && `, ${l.hospital}`}</li>)}</ul></details>}</div> {canDelete(ws, batchDone(ws, f.id)) ? <RemoveFile id={f.id} name={f.name} /> : <span className="quiet">{FILE} {askOwner(ws)}</span>}</li>; })}</ul> : <p className="quiet">None yet. <a href="/sample-placement.csv" download>Download a made-up file</a> to see the layout.</p>}</section></>;
}

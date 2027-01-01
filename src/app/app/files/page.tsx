import type { Metadata } from "next";
import { ImportForm, RemoveFile } from "@/client/desk-forms";
import { batchDone } from "@/product/accounts";
import { askOwner, canDelete } from "@/product/finished";
import { FILE } from "@/product/kept";
import { listHospitals } from "@/product/hospitals";
import type { BatchRow } from "@/product/types";
import { many, niceDate } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf, today } from "@/server/zone";
export const metadata: Metadata = { title: "Placement files" };
export default async function Page() {
  const ws = await pageWorkspace(), files = ws.data.list<BatchRow>("batch", { desc: true });
  return <><h1>Placement files</h1><p>Add the list of accounts a hospital has sent you. Each account goes straight into the right pile.</p><ImportForm today={today(ws)} hospitals={listHospitals(ws).map((h) => [h.id, h.name])} />
    <section aria-labelledby="old"><h2 id="old">Files you have added</h2>{files.length ? <ul className="plainrows">{files.map((f) => <li key={f.id}><span><b>{f.name}</b><br />{many(f.accounts, "account")}, {niceDate(dayOf(ws, f.created_at))}</span> {canDelete(ws, batchDone(ws, f.id)) ? <RemoveFile id={f.id} name={f.name} /> : <span className="quiet">{FILE} {askOwner(ws)}</span>}</li>)}</ul> : <p className="quiet">None yet. <a href="/sample-placement.csv" download>Download a made-up file</a> to see the layout.</p>}</section></>;
}

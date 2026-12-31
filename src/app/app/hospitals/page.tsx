import type { Metadata } from "next";
import Link from "next/link";
import { HospitalForm } from "@/client/desk-forms";
import { states } from "@/engine/data/states";
import { sorted } from "@/product/accounts";
import { bandsOf, listHospitals } from "@/product/hospitals";
import { many, offWords } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Hospitals" };
export default async function Page() {
  const ws = await pageWorkspace(), hs = listHospitals(ws), all = sorted(ws);
  return <><h1>Hospitals</h1>{hs.length > 0 && <ul className="houses">{hs.map((h) => { const n = all.filter((r) => r.hospital_id === h.id).length; return <li key={h.id} data-wait={!h.approved_at || undefined}><h2><Link href={`/app/hospitals/${h.id}`}>{h.name}</Link></h2><p>{states[h.state] ?? "State not set"}, {many(n, "account")}</p>{h.approved_at ? <ul className="steps-list">{bandsOf(h).map((b) => <li key={`${b.upTo}${b.who}${b.off}`}><b>{offWords(b.off)}</b> up to {b.upTo}%{b.who !== "all" && `, ${b.who}`}</li>)}</ul> : <p className="flag">{h.policy_file ? "Policy read. Check it and approve it." : "No policy yet. Its patients can't be asked."}</p>}</li>; })}</ul>}
    <details className="card" open={!hs.length}><summary>Add a hospital</summary><HospitalForm states={Object.entries(states)} /></details></>;
}

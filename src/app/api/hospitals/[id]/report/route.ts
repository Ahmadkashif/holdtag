import { agencyOf, leftOut, sorted } from "@/product/accounts";
import { getHospital } from "@/product/hospitals";
import { outcome, reportPdf } from "@/product/papers";
import { csv } from "@/product/words";
import { api, download } from "@/server/api";
import { today } from "@/server/zone";
/** The report for the hospital, as a PDF or a spreadsheet. */
export const GET = api(async ({ ws, params, req }) => {
  const h = getHospital(ws, params.id), rows = sorted(ws).filter((r) => r.hospital_id === h.id), left = leftOut(ws).filter((l) => l.hospital_id === h.id), name = `${h.name.replace(/[^\p{L}\p{N} ]/gu, "")} check ${today(ws)}`;
  if (new URL(req.url).searchParams.get("as") === "csv") return download(csv([["Account", "Balance", "First bill", "Applications taken to", "Asked on", "Asked how", "On hold from", "Sent to hospital", "Decided", "Still owed", "What happened"], ...rows.map((r) => [r.ref, r.balance_cents / 100, r.first_bill, r.applyBy, r.asked_on, r.asked_how, r.held_on, r.sent_on, r.decided_on, r.owed_cents === null ? null : r.owed_cents / 100, outcome(r)]), ...left.map((l) => [l.ref || "No number", null, null, null, null, null, null, null, null, null, `Not added: ${l.what} (${l.file}, line ${l.line})`])]), `${name}.csv`, "text/csv; charset=utf-8");
  return download(await reportPdf(h, rows, agencyOf(ws), ws, left), `${name}.pdf`, "application/pdf");
});

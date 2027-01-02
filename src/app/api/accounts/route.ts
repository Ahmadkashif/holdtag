import { z } from "zod";
import { agencyOf, linked, move, readyForLink, sorted } from "@/product/accounts";
import { holdWhy } from "@/product/papers";
import { Day } from "@/product/types";
import { csv } from "@/product/words";
import { api, download } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { getShare, makeShare } from "@/server/share";
import { today } from "@/server/zone";
const LINKS = ["Account", "Patient", "Hospital", "Link"];
export const GET = api(({ ws, req }) => {
  const rows = sorted(ws), what = new URL(req.url).searchParams.get("as");
  if (what === "holds") return download(csv([["Hospital", "Account", "On hold from", "State"], ...rows.flatMap((r) => { const why = holdWhy(r); return why ? [[r.hospital, r.ref, ["send", "waiting"].includes(r.box) ? r.held_on : null, why]] : []; })]), `On hold ${today(ws)}.csv`, "text/csv; charset=utf-8");
  // The file with the links, once more, for the ones that were not sent yet.
  if (what === "links") return download(csv([LINKS, ...rows.filter((r) => r.box === "linked").flatMap((r) => { const s = getShare(ws, "placement", r.id); return s ? [[r.ref, r.patient, r.hospital, s.url]] : []; })]), `Links ${today(ws)}.csv`, "text/csv; charset=utf-8");
  return { accounts: rows };
});
/** Makes a link for every account in "Ask first", up to 500 at a time, as a file for the agency's own mail or text system. */
export const POST = api(({ ws }) => {
  if (!agencyOf(ws)) throw new Oops(409, "First add your agency's details and wording in Settings.", "no_agency");
  const rows = sorted(ws).filter((r) => r.box === "ask").slice(0, 500); if (!rows.length) throw new Oops(409, "No account is waiting to be asked.");
  const lines = rows.map((r) => { readyForLink(ws, r.id); const { url } = makeShare(ws, "placement", r.id, { days: 60 }); linked(ws, r.id); return [r.ref, r.patient, r.hospital, url]; });
  return { count: rows.length, csv: csv([LINKS, ...lines]) };
});
/** The links were sent from the agency's own system on that day. Only then have the patients been asked. */
export const PATCH = api(async ({ ws, body }) => {
  const { on } = await body(z.object({ do: z.literal("asked"), on: Day })), rows = sorted(ws).filter((r) => r.box === "linked"); if (!rows.length) throw new Oops(409, "There are no links to send.");
  db().transaction(() => { for (const r of rows) move(ws, r.id, { do: "asked", on }); })(); return { count: rows.length };
});

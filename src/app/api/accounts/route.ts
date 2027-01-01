import { agencyOf, linked, readyForLink, sorted } from "@/product/accounts";
import { HELD } from "@/product/types";
import { csv } from "@/product/words";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
import { makeShare } from "@/server/share";
import { today } from "@/server/zone";
export const GET = api(({ ws, req }) => {
  const rows = sorted(ws), what = new URL(req.url).searchParams.get("as");
  if (what === "holds") return download(csv([["Hospital", "Account", "On hold from", "State"], ...rows.filter((r) => HELD.includes(r.state)).map((r) => [r.hospital, r.ref, r.held_on, r.state === "sent" ? "With the hospital" : "Papers to send"])]), `On hold ${today(ws)}.csv`, "text/csv; charset=utf-8");
  return { accounts: rows };
});
/** Makes a link for every account in "Ask first", up to 500 at a time, as a file for the agency's own mail or text system. */
export const POST = api(({ ws }) => {
  if (!agencyOf(ws)) throw new Oops(409, "First add your agency's details and wording in Settings.", "no_agency");
  const rows = sorted(ws).filter((r) => r.box === "ask").slice(0, 500); if (!rows.length) throw new Oops(409, "No account is waiting to be asked.");
  const lines = rows.map((r) => { readyForLink(ws, r.id); const { url } = makeShare(ws, "placement", r.id, { days: 60 }); linked(ws, r.id); return [r.ref, r.patient, r.hospital, url]; });
  return { count: rows.length, csv: csv([["Account", "Patient", "Hospital", "Link"], ...lines]) };
});

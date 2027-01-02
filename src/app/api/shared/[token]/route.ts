import { z } from "zod";
import { applying, declining, saying } from "@/product/accounts";
import { keepAccount } from "@/product/kept";
import { behind, cookieOf, hasPass, openWith } from "@/product/patient";
import { Apply, HELD, type PlacementRow, Say } from "@/product/types";
import { visitor } from "@/server/api";
import { Oops } from "@/server/errors";
import { today } from "@/server/zone";

const Ask = z.discriminatedUnion("do", [
  z.object({ do: z.literal("open"), born: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Give the whole date") }), z.object({ do: z.literal("wrong") }), z.object({ do: z.literal("no") }),
  z.object({ do: z.literal("say") }).extend(Say.shape), z.object({ do: z.literal("apply") }).extend(Apply.shape),
]);
/** The patient's side of a link. Only "open" and "wrong" work before the date of birth has been given. */
export const POST = visitor<PlacementRow>("placement", async ({ visit, req, body }) => {
  const token = decodeURIComponent(new URL(req.url).pathname.split("/").at(-1)!), g = await body(Ask), { row } = visit;
  if (g.do === "open") { const cookie = openWith(row, token, g.born); if (row.state === "linked") visit.update({ state: "asked", asked_on: today({ id: visit.workspaceId }), asked_how: "link" }); visit.record("Patient", "patient.opened", row.ref); return Response.json({ ok: true }, { headers: { "set-cookie": cookie, "cache-control": "no-store" } }); }
  if (g.do === "wrong") { if (HELD.includes(row.state)) throw new Oops(409, "Thank you. Please call the number on the page."); if (["new", "linked", "asked", "silent"].includes(row.state)) { visit.update({ state: "wrong" }); visit.record("Visitor", "account.wrong", row.ref); } return; }
  if (!hasPass(row, token, cookieOf(req.headers.get("cookie"), token))) throw new Oops(403, "Give your date of birth again.", "locked");
  const { hospital, ws } = behind(visit);
  if (g.do === "say") { const now = saying(hospital, row, g, "patient", today(ws)); if (row.finished_at) keepAccount({ data: ws.data, userName: "Patient" }, row); visit.update(now); visit.record("Patient", "patient.answered", row.ref); return; }
  if (g.do === "apply") { visit.update(applying(hospital, row, g, today(ws))); visit.record("Patient", "account.held", row.ref); return; }
  if (!["new", "linked", "asked", "silent", "passed"].includes(row.state)) throw new Oops(409, "Your application is already on its way. Call the number on this page to take it back.");
  visit.update(declining(hospital, row, "link", today(ws))); visit.record("Patient", "account.declined", row.ref);
});

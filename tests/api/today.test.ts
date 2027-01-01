import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { addDays } from "@/engine/check";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { Browser, type Person, signUp } from "./helpers";
import { account, contact, family, file, share } from "./made";

let reader: Person;
vi.mock("@/server/page", () => ({ pageWorkspace: async () => ({ id: reader.ws, name: "Workshop", role: "owner", userId: reader.userId, userName: "Lee", sample: false, data: scoped(reader.ws) }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }), notFound() { throw new Error("not found"); } }));
afterEach(() => { vi.useRealTimers(); });
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const get = async (p: Person, id: string) => (await p.ok("GET", `/api/accounts/${id}`)).account;
const go = (p: Person, id: string, body: object) => p.call("PATCH", `/api/accounts/${id}`, body);
const words = async (data: Uint8Array) => { const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs"), doc = await getDocument({ data, useSystemFonts: false }).promise, out: string[] = []; for (let n = 1; n <= doc.numPages; n++) out.push((await (await doc.getPage(n)).getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ")); return out.join(" ").replace(/\s+/g, " "); };
const pdf = async (p: { get(url: string): Promise<Response> }, url: string) => words(new Uint8Array(await (await p.get(url)).arrayBuffer()));

// Ten in the evening in Los Angeles is already the next day in New York and in UTC. In Tokyo it is a day later than in both.
const PLACES = [["America/Los_Angeles", "2027-01-15T06:00:00Z", "2027-01-14", "January 14, 2027"], ["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14", "January 14, 2027"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15", "January 15, 2027"]] as const;
test.each(PLACES)("%s: holds, papers and the days you can enter go by the day there", async (zone, now, day, nice) => {
  at(now); const p = reader = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone }); const a = await account(p, { bill: addDays(day, -40) }), v = new Browser(), url = `/api/shared/${await share(p, a.id)}`;
  // The patient's own browser doesn't matter. The agency's day counts.
  for (const b of [{ do: "open", born: "1980-03-09" }, { do: "say", ...family }, { do: "apply", ...contact }]) await v.ok("POST", url, b);
  expect(await get(p, a.id)).toMatchObject({ asked_on: day, held_on: day });
  for (const text of [await pdf(v, `${url}/papers`), await pdf(p, `/api/accounts/${a.id}/papers`)]) expect(text).toContain(`Signed by typing: Jordan Sample, ${nice}.`);
  expect(await pdf(p, `/api/hospitals/${a.hospital}/report`)).toContain(`approved by ${p.email.split("@")[0]} on ${nice}`);
  for (const [what, path] of [["holds", "/api/accounts?as=holds"], ["export", "/api/workspace/export"]]) expect([what, decodeURIComponent((await p.get(path!)).headers.get("content-disposition")!)]).toEqual([what, expect.stringContaining(day)]);
  const page = renderToStaticMarkup(await ((await import("@/app/app/accounts/[id]/page")).default as unknown as (x: object) => Promise<ReactElement>)({ params: Promise.resolve({ id: a.id }) })); expect(page).toContain(`max="${day}"`);
  const sent = (on: string) => go(p, a.id, { do: "sent", on, how: "email" }); expect([(await sent(addDays(day, 1))).status, (await sent(addDays(day, -1))).status, (await sent(day)).status]).toEqual([400, 400, 200]);
  const decided = (on: string) => go(p, a.id, { do: "decided", on, what: "free", owedCents: null }); expect([(await decided(addDays(day, 1))).status, (await decided(day)).status]).toEqual([400, 200]);
});
test.each(PLACES)("%s: an account isn't past its time before its last evening there is over", async (zone, now, day) => {
  at(now); const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone });
  const last = await account(p, { bill: addDays(day, -240) }, "Last"), over = await account(p, { bill: addDays(day, -241) }, "Over");
  expect(await get(p, last.id)).toMatchObject({ box: "ask", daysLeft: 0 }); expect((await get(p, over.id)).box).toBe("late");
  const pass = async (id: string) => (await go(p, id, { do: "passed" })).status; expect([await pass(last.id), await pass(over.id)]).toEqual([409, 200]);
  // A first bill from tomorrow isn't taken, and one from today is.
  const add = async (tag: string, bill: string) => (await p.post("/api/batches", file(1, tag, { bill, hospital: "Last" }))).status; expect([await add("T", day), await add("M", addDays(day, 1))]).toEqual([200, 400]);
});
test("a new zone leaves every saved day as it is, and the history shows the agency's own time", async () => {
  const p = reader = await signUp(), a = await account(p); for (const b of [{ do: "phone", ...family }, { do: "apply", ...contact }]) await p.ok("PATCH", `/api/accounts/${a.id}`, b);
  const saved = () => ["placement", "hospital", "batch"].map((t) => db().prepare(`select * from ${t} where workspace_id = ?`).all(p.ws)), before = saved();
  for (const zone of ["Pacific/Auckland", "Pacific/Honolulu"]) { await p.ok("PUT", "/api/workspace/zone", { zone }); expect(saved()).toEqual(before); }
  db().prepare("update audit set at = '2027-01-15T06:05:00.000Z' where workspace_id = ?").run(p.ws); const log = renderToStaticMarkup(await ((await import("@/app/app/history/page")).default as unknown as () => Promise<ReactElement>)());
  expect(log).toMatch(/Jan 14, 2027, 8:05\sPM/); expect(log).toContain("changed the time zone"); expect(log).not.toContain("UTC");
});

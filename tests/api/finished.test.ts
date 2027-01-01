import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { db } from "@/server/db";
import { Browser, join, type Person, signUp } from "./helpers";
import { account, approved, BANDS, contact, family, file, policyFile, recent, share } from "./made";

const team = async () => { const o = await signUp(); return { o, m: await join(o) }; };
const go = (p: Person, id: string, ...steps: object[]) => steps.reduce(async (n, s) => { await n; await p.ok("PATCH", `/api/accounts/${id}`, s); }, Promise.resolve());
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()), apply = [{ do: "phone", ...family }, { do: "apply", ...contact }], sent = { do: "sent", on: day, how: "email" }, free = { do: "decided", on: day, what: "free", owedCents: null }, undo = { do: "undo" };
const past = (o: Person, id: string) => (db().prepare("select was, by_name from past_account where workspace_id = ? and placement_id = ? order by created_at, rowid").all(o.ws, id) as { was: string; by_name: string }[]).map((r) => ({ ...JSON.parse(r.was), by: r.by_name }));
const logged = (o: Person, action: string) => JSON.parse((db().prepare("select before from audit where workspace_id = ? and action = ? order by id desc limit 1").get(o.ws, action) as { before: string }).before);
const me = (p: Person) => p.email.split("@")[0];
async function refused(p: Person, url: string, why: RegExp) { const r = await p.call("DELETE", url), { error } = await r.json(); expect([r.status, error]).toEqual([403, expect.stringMatching(why)]); expect(error).toMatch(/Only an owner can delete it\. Ask person\d+\.$/); }
const FILE = /^A patient in this file has applied, or an account in it was closed\./, HOSPITAL = /^This hospital's policy was approved\./;

test("a member can delete a file nobody has answered, and a hospital without an approved policy", async () => {
  const { o, m } = await team(), a = await account(o); await go(m, a.id, { do: "phone", ...family }); await m.ok("DELETE", `/api/batches/${a.batch}?sure=1`);
  const { hospital } = await m.ok("POST", "/api/hospitals", { name: "Plain" }); await m.ok("DELETE", `/api/hospitals/${hospital.id}`);
});
test.each([["applied", apply], ["sent", [...apply, sent]], ["decided", [...apply, sent, free]], ["taken back", [...apply, { ...free, what: "withdrawn" }]], ["not wanted", [{ do: "decline" }]], ["silent", [{ do: "phone", ...family }, { do: "silent" }]]])("only an owner can delete a file with an account that is %s, and the history keeps what happened", async (_, steps) => {
  const { o, m } = await team(), a = await account(o); await go(m, a.id, ...steps); const url = `/api/batches/${a.batch}`; await refused(m, `${url}?sure=1`, FILE); await refused(m, url, FILE);
  await o.ok("DELETE", `${url}?sure=1`); const was = logged(o, "file.deleted"); expect(was).toMatchObject({ accounts: 1, finished: [{ ref: "Example General-0" }] });
  // The privacy page says that deleting a file deletes its patients.
  expect(JSON.stringify(was)).not.toMatch(/Jordan|1980|41000/); expect(past(o, a.id)).toEqual([]);
});
test("taking a step back first doesn't get round it, and keeps what it undid", async () => {
  const { o, m } = await team(), a = await account(o); await go(m, a.id, ...apply, sent, { do: "decided", on: day, what: "part", owedCents: 5000 }, undo, undo);
  expect(past(o, a.id)).toMatchObject([{ state: "part", sent_on: day, decided_on: day, owed_cents: 5000, by: me(m) }, { state: "sent", sent_on: day, sent_how: "email", by: me(m) }]); expect(logged(o, "account.undone")).toEqual({ state: "sent", on: day, how: "email" });
  await refused(m, `/api/batches/${a.batch}?sure=1`, FILE);
  const b = await account(o, {}, "Second"); await go(m, b.id, { do: "phone", ...family }, { do: "decline" }, { do: "again" }); expect(past(o, b.id)).toMatchObject([{ state: "declined", asked_on: expect.any(String) }]); expect(JSON.parse(past(o, b.id)[0].answers).family.people).toBe(4); await refused(m, `/api/batches/${b.batch}?sure=1`, FILE);
});
test("a correction keeps the name, the birth date and the note it replaces", async () => {
  const { o, m } = await team(), a = await account(o); await go(m, a.id, ...apply, sent); const fix = { do: "fix", patient: "Other Person", born: "1970-01-02", balanceCents: 234000, firstBill: recent(), insured: null, note: "New" };
  await go(m, a.id, fix, fix); expect(past(o, a.id)).toMatchObject([{ patient: "Jordan Sample", born: "1980-03-09", note: "", by: me(m) }]);
});
test("a patient who changes their mind on the link doesn't wipe what they said before", async () => {
  const { o } = await team(), a = await account(o), token = await share(o, a.id), v = new Browser(), url = `/api/shared/${token}`;
  for (const b of [{ do: "open", born: "1980-03-09" }, { do: "say", ...family }, { do: "no" }, { do: "say", ...family, people: 2 }]) await v.ok("POST", url, b);
  const [was, ...more] = past(o, a.id); expect(more).toEqual([]); expect(was).toMatchObject({ state: "declined", by: "Patient" }); expect(JSON.parse(was.answers).family.people).toBe(4);
});
test("an approved policy stays with its file when it is replaced, and only an owner can delete the hospital", async () => {
  const { o, m } = await team(), id = await approved(o), url = `/api/hospitals/${id}`, first = (await m.ok("POST", `${url}/policy`, await policyFile())).hospital.policy_file; await m.ok("PUT", `${url}/policy`, { bands: BANDS, windowDays: 300 });
  const second = (await m.ok("POST", `${url}/policy`, await policyFile())).hospital.policy_file, third = (await m.ok("POST", `${url}/policy`, await policyFile())).hospital.policy_file;
  // The second one was never approved, so nothing keeps it.
  expect(await Promise.all([first, second, third].map(async (f) => (await m.get(`/api/files/${f}`)).status))).toEqual([200, 404, 200]);
  expect(db().prepare("select file_id, window_days, approved_by, by_name from past_paper where workspace_id = ? and window_days = 300").all(o.ws)).toEqual([{ file_id: first, window_days: 300, approved_by: me(m), by_name: me(m) }]);
  await refused(m, url, HOSPITAL); await o.ok("DELETE", url); expect((await o.get(`/api/files/${first}`)).status).toBe(404); expect(logged(o, "hospital.deleted")).toMatchObject({ name: "Example General", days: 240 });
});
test("records from before this change get the mark too, also where the step was taken back", async () => {
  const { o, m } = await team(), done = await account(o, {}, "Done"), back = await account(o, {}, "Back"), none = await account(o, {}, "None"); await go(m, done.id, ...apply); await go(m, back.id, { do: "decline" }, { do: "again" });
  const free2 = (await o.ok("POST", "/api/batches", file(1, "Free", { hospital: "New Place" }))).batch.id as string, d = db(); for (const t of ["placement_finished", "placement_finished_new", "hospital_finished", "hospital_finished_new"]) d.exec(`drop trigger ${t}`);
  d.exec("drop table past_account; drop table past_paper; alter table placement drop column finished_at; alter table hospital drop column finished_at"); d.exec(readFileSync("migrations/0101_finished.sql", "utf8"));
  for (const b of [done, back]) await refused(m, `/api/batches/${b.batch}?sure=1`, FILE); for (const b of [none.batch, free2]) await m.ok("DELETE", `/api/batches/${b}?sure=1`); await refused(m, `/api/hospitals/${none.hospital}`, HOSPITAL);
});

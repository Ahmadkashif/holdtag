// What the desk, the hold list and the hospital's report may say about an account.
import { readFileSync } from "node:fs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { expect, test } from "vitest";
import { addDays } from "@/engine/check";
import { pdfLines } from "@/engine/pages";
import { headline, tally } from "@/product/papers";
import { BOX } from "@/product/types";
import { db } from "@/server/db";
import { Browser, type Person, signUp, upload } from "./helpers";
import { account, agency, approved, BANDS, contact, family, file, hospital, recent, share } from "./made";

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()), born = { do: "open", born: "1980-03-09" };
const go = (p: Person, id: string, ...steps: object[]) => steps.reduce(async (n, s) => { await n; await p.ok("PATCH", `/api/accounts/${id}`, s); }, Promise.resolve());
const get = async (p: Person, id: string) => (await p.ok("GET", `/api/accounts/${id}`)).account, all = async (p: Person) => (await p.ok("GET", "/api/accounts")).accounts;
const refuse = async (r: Promise<Response>, status: number, say: RegExp) => { const res = await r; expect([res.status, (await res.json()).error]).toEqual([status, expect.stringMatching(say)]); };
const report = async (p: Person, h: string) => (await pdfLines(new Uint8Array(await (await p.get(`/api/hospitals/${h}/report`)).arrayBuffer()))).flat().join(" ").replace(/\s+/g, " ");
const sheet = async (p: Person, h: string) => (await p.get(`/api/hospitals/${h}/report?as=csv`)).text(), holds = async (p: Person) => (await p.get("/api/accounts?as=holds")).text();
const apply = [{ do: "phone", ...family }, { do: "apply", ...contact }], sent = { do: "sent", on: today, how: "email" }, decided = (what: string, owedCents: number | null = null) => ({ do: "decided", on: today, what, owedCents });

test("a link that was made is not a patient who was asked", async () => {
  const p = await signUp(), h = await approved(p); await p.ok("PUT", "/api/agency", agency); await p.ok("POST", "/api/batches", file(3)); const made = await p.ok("POST", "/api/accounts"); expect(made.count).toBe(3);
  const rows = await all(p); for (const r of rows) expect(r).toMatchObject({ state: "linked", box: "linked", asked_on: null }); expect(headline(tally(rows))).toBe("3 links to send");
  expect(await report(p, h)).toMatch(/Patients asked 0 Not asked yet 3/); expect(await report(p, h)).not.toMatch(/Asked \w+ \d/); expect(await holds(p)).toMatch(/A-0,,"?Link made, not sent/);
  // One patient opens it, so it was sent. For the others, a person says when.
  const who = new Browser(), token = made.csv.match(/\/s\/([\w-]{22})/)[1], first = rows.find((r: { ref: string }) => r.ref === made.csv.split("\r\n")[1].split(",")[0]); await who.ok("POST", `/api/shared/${token}`, born); expect(await get(p, first.id)).toMatchObject({ state: "asked", asked_on: today, asked_how: "link" });
  await refuse(p.call("PATCH", "/api/accounts", { do: "asked", on: addDays(today, 1) }), 400, /future/); expect(await p.ok("PATCH", "/api/accounts", { do: "asked", on: today })).toEqual({ count: 2 });
  expect(headline(tally(await all(p)))).toBe("3 patients haven't answered yet"); expect(await report(p, h)).toMatch(/Patients asked 3 Not asked yet 0/);
});
test("the headline never says that all is done while a pile still waits", () => {
  const none = Object.fromEntries(Object.keys(BOX).map((b) => [b, 0])) as ReturnType<typeof tally>; expect(headline(none)).toBe("Every account is closed");
  for (const b of Object.keys(BOX) as (keyof typeof BOX)[]) { const say = headline({ ...none, [b]: 2 }); if (["checked", "unasked", "free"].includes(b)) expect(say).toBe("Every account is closed"); else expect([b, say]).toEqual([b, expect.stringMatching(/^2 /)]); }
});
test("a link that isn't sent goes back, and one that reached the wrong person was not an ask", async () => {
  const p = await signUp(), a = await account(p); await share(p, a.id); await go(p, a.id, { do: "again" }); expect(await get(p, a.id)).toMatchObject({ state: "new", box: "ask", linked_on: null });
  await new Browser().ok("POST", `/api/shared/${await share(p, a.id)}`, { do: "wrong" }); expect(await get(p, a.id)).toMatchObject({ box: "wrong" }); expect(await report(p, a.hospital)).toMatch(/Patients asked 0 Not asked yet 1/); expect(await holds(p)).toContain("Example General-0");
});
test("a patient who answered is never filed as no answer", async () => {
  const p = await signUp(), a = await account(p), who = new Browser(), at = `/api/shared/${await share(p, a.id)}`; for (const b of [born, { do: "say", ...family }]) await who.ok("POST", at, b);
  expect(await get(p, a.id)).toMatchObject({ state: "asked", box: "told" }); expect(await holds(p)).toMatch(/Example General-0,,"?Answered, not applied/); expect(await report(p, a.hospital)).toContain("Answered, not applied yet");
  // A corrected balance doesn't wipe the answers.
  await go(p, a.id, { do: "fix", patient: "Jordan Sample", born: "1980-03-09", balanceCents: 100_000, firstBill: recent(), insured: null, note: "" }); const now = await get(p, a.id); expect(now.box).toBe("told"); expect(JSON.parse(now.answers)).toMatchObject({ family: { people: 4 }, check: { left: 0 } });
  await go(p, a.id, { do: "silent" }); expect((await get(p, a.id)).box).toBe("checked"); const said = await report(p, a.hospital); expect(said).toContain("Answered, didn't apply"); expect(said).not.toContain("Asked, no answer");
});
test("an account closed without asking lies in a pile that says so", async () => {
  const p = await signUp(), a = await account(p, { bill: recent(300) }); await go(p, a.id, { do: "passed" }); expect((await get(p, a.id)).box).toBe("unasked"); expect(BOX.unasked.say).toMatch(/nobody asked/i); expect(BOX.checked.say).not.toMatch(/answered, with/);
  expect(await report(p, a.hospital)).toMatch(/Patients asked 0 Not asked yet 0 Past the time to apply, not asked 1/);
});
test("the hold list names everyone who must not be chased, and why", async () => {
  const p = await signUp(), make = async (name: string, x: { bill?: string } = {}) => account(p, x, name); const list = async () => (await holds(p)).split("\r\n").slice(1, -1).map((l) => l.split(",")).map((c) => [c[0], c.slice(3).join(",").replaceAll('"', "")]).sort();
  await make("Ask"); const silent = await make("Silent"), late = await make("Late", { bill: recent(300) }), held = await make("Held"), free = await make("Free"), no = await make("No"), out = await make("Out");
  await p.ok("POST", "/api/batches", file(1, "N", { hospital: "No policy" })); await go(p, silent.id, { do: "phone", ...family }, { do: "silent" }); await go(p, held.id, ...apply); await go(p, free.id, ...apply, sent, decided("free")); await go(p, no.id, ...apply, sent, decided("no")); await go(p, out.id, { do: "phone", ...family });
  expect((await get(p, late.id)).box).toBe("late"); expect(await list()).toEqual([["Ask", "Not asked yet"], ["Free", "Nothing owed"], ["Held", "Papers to send"], ["No policy", "Something is missing"], ["Out", "Answered, not applied"]]);
});
test("lines left out of a file stay on the file and in the hospital's report", async () => {
  const p = await signUp(), h = await approved(p), two = await approved(p, { name: "Second" }), line = (ref: string, x: string, name = "Example General") => `${ref},Jordan Sample,${x},${name}`;
  const f = { name: "june.csv", map: {}, text: ["Account,Patient,DOB,Balance,First bill,Hospital", line("T-1", `1980-03-09,10,${recent()}`), line("T-1", `1980-03-09,10,${recent()}`, "Second"), line("T-1", `1980-03-09,99,${recent()}`), line("B-1", `soon,10,${recent()}`), line("B-2", `1980-03-09,-10,${recent()}`), line("", `1980-03-09,10,${recent()}`), line("B-3", "1980-03-09,10,", "")].join("\n") };
  const out = await p.ok("POST", "/api/batches", f); expect(out.added).toBe(2); expect(out.bad).toHaveLength(5); const say = await report(p, h); expect(say).toMatch(/Accounts 1 .*Lines left out of your files 4/); for (const w of ["T-1", "B-1", "B-2", "No number", "twice"]) expect(say).toContain(w);
  expect(await report(p, two)).not.toContain("Lines left out"); expect(await sheet(p, h)).toMatch(/B-2,[^\r]*Not added/);
  const { batches } = await p.ok("GET", "/api/batches"); expect(batches[0].left).toHaveLength(5);
  // A line that is put right in a later file is no longer missing.
  await p.ok("POST", "/api/batches", { ...f, name: "again.csv", text: ["Account,Patient,DOB,Balance,First bill,Hospital", line("B-1", `1980-03-09,10,${recent()}`)].join("\n") }); expect(await report(p, h)).toMatch(/Accounts 2 .*Lines left out of your files 3/);
});
test("no policy is approved or used without the hospital's state", async () => {
  const p = await signUp(); await p.ok("PUT", "/api/agency", agency); await p.ok("POST", "/api/batches", file(1, "H", { hospital: "Sample Island Hospital" })); const [row] = await all(p), at = `/api/hospitals/${row.hospital_id}`;
  await refuse(p.call("PUT", `${at}/policy`, { bands: BANDS, windowDays: 240 }), 409, /state first.*Alaska and Hawaii/); await p.ok("PUT", `${at}/policy`, { bands: BANDS, windowDays: 240, state: "HI" });
  await go(p, row.id, { do: "phone", people: 1, paid: 36_000, pay: "year", insured: false }); expect(JSON.parse((await get(p, row.id)).answers)).toMatchObject({ place: "HI", check: { band: { off: 100 }, freeTo: 36_720 } });
  await refuse(p.call("PATCH", at, hospital({ name: "Sample Island Hospital", state: "" })), 409, /state/);
  // The wrong state was chosen: the answers are read again with the right one.
  const b = await account(p, {}, "Placeholder Shore", "OH"); await go(p, b.id, { do: "phone", people: 1, paid: 36_000, pay: "year", insured: true }); expect((await get(p, b.id)).box).toBe("told"); await p.ok("PATCH", `/api/hospitals/${b.hospital}`, hospital({ name: "Placeholder Shore", state: "HI" })); expect(await get(p, b.id)).toMatchObject({ box: "ask", better: true });
});
test("what the reader didn't use must be looked at before the lines are approved, and stays on the page", async () => {
  const p = await signUp(), h = (await p.ok("POST", "/api/hospitals", hospital())).hospital.id, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica), page = pdf.addPage([612, 792]);
  ["Income at or below 200% of the poverty level receives free care.", "Applicants must be residents of Sample County to receive assistance.", "You may apply for up to 240 days after the first billing statement."].forEach((t, i) => page.drawText(t, { x: 50, y: 700 - i * 20, size: 10, font: f }));
  const { hospital: row } = await p.ok("POST", `/api/hospitals/${h}/policy`, upload("policy.pdf", new Uint8Array(await pdf.save()))), notes = JSON.parse(row.reading).notes; expect(notes).toMatchObject([{ kind: "home", page: 1 }]);
  const put = (looked?: string[]) => p.call("PUT", `/api/hospitals/${h}/policy`, { bands: [{ upTo: 200, off: 100, who: "all" }], windowDays: 240, looked }); await refuse(put(), 400, /Look at these in the policy first.*live/); await refuse(put(["other"]), 400, /first/);
  const ok = await (await put([notes[0].id])).json(); expect(JSON.parse(ok.hospital.looked)).toEqual([notes[0].id]); expect((await put()).status).toBe(200);
});
test("a better policy reaches the patients who answered before it", async () => {
  const p = await signUp(), a = await account(p), b = await account(p, {}, "Other"), who = new Browser(), token = await share(p, a.id), ann = { do: "say", people: 1, paid: 50_000, pay: "year", insured: false }; for (const x of [born, ann]) await who.ok("POST", `/api/shared/${token}`, x);
  await go(p, b.id, { ...ann, do: "phone" }, { do: "decline" }); for (const h of [a.hospital, b.hospital]) await p.ok("PUT", `/api/hospitals/${h}/policy`, { bands: [...BANDS, { upTo: 400, off: 40, who: "all" }], windowDays: 240 });
  for (const id of [a.id, b.id]) expect(await get(p, id)).toMatchObject({ box: "ask", better: true }); expect(headline(tally(await all(p)))).toBe("2 patients to ask first");
  // Applying now uses the policy of today.
  await who.ok("POST", `/api/shared/${token}`, { do: "apply", ...contact }); expect(JSON.parse((await get(p, a.id)).answers)).toMatchObject({ check: { band: { off: 40 }, listedTo: 63_840 } });
  // Asked again, and still no: it is closed, and doesn't come back.
  await go(p, b.id, { do: "decline" }); expect(await get(p, b.id)).toMatchObject({ box: "checked", better: false });
  // A new link for the same account does not go round in circles.
  await p.ok("PUT", `/api/hospitals/${b.hospital}/policy`, { bands: [{ upTo: 400, off: 100, who: "all" }], windowDays: 240 }); expect((await p.ok("POST", "/api/accounts")).count).toBe(1); await p.ok("PATCH", "/api/accounts", { do: "asked", on: today }); expect((await get(p, b.id)).box).toBe("told"); await refuse(p.post("/api/accounts"), 409, /No account is waiting/);
});
test("a refusal stays on record when the patient asks the hospital to look again", async () => {
  const p = await signUp(), a = await account(p); await go(p, a.id, ...apply, sent, decided("no")); await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { do: "appeal", on: addDays(today, 1), how: "mail" }), 400, /future/);
  await go(p, a.id, { do: "appeal", on: today, how: "mail" }); expect(await get(p, a.id)).toMatchObject({ state: "sent", box: "waiting", decided_on: null, owed_cents: null, sent_how: "mail" }); expect(await holds(p)).toContain("Example General-0");
  let say = await report(p, a.hospital); expect(say).toMatch(/Hospital did not approve it \w+ \d+, \d+\. Asked to look again/); expect(say).toMatch(/Not approved at least once 1/);
  await go(p, a.id, { do: "undo" }); expect(await get(p, a.id)).toMatchObject({ state: "no", decided_on: today, owed_cents: 234_000, sent_how: "email", earlier: "[]" });
  await go(p, a.id, { do: "appeal", on: today, how: "mail" }, decided("part", 5000), { do: "appeal", on: today, how: "fax" }, decided("free")); say = await report(p, a.hospital); expect(say).toMatch(/Hospital did not approve it .*\$50 still owed.*Hospital took the whole bill off/); expect(await get(p, a.id)).toMatchObject({ box: "free", owed_cents: 0 });
});
test("an application with papers missing stays on hold", async () => {
  const p = await signUp(), a = await account(p), until = addDays(today, 20), missing = { do: "missing", on: today, papers: "Last tax return", until }; await refuse(p.call("PATCH", `/api/accounts/${a.id}`, missing), 409, /moved on/); await go(p, a.id, ...apply, sent);
  await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { ...missing, until: addDays(today, -1) }), 400, /before/); await go(p, a.id, missing); expect(await get(p, a.id)).toMatchObject({ state: "missing", box: "send" }); expect(await holds(p)).toMatch(/Example General-0,[\d-]+,Papers missing/);
  await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { do: "lapsed", on: today }), 409, /gave the patient until/); await go(p, a.id, sent); expect(await get(p, a.id)).toMatchObject({ state: "sent", missing: null }); expect(await report(p, a.hospital)).toMatch(/asked for papers .*Sent again/);
  await go(p, a.id, { do: "undo" }); expect(await get(p, a.id)).toMatchObject({ state: "missing" }); await go(p, a.id, { do: "undo" }); expect(await get(p, a.id)).toMatchObject({ state: "sent", missing: null });
  const b = await account(p, {}, "Other"); await go(p, b.id, ...apply, sent, { ...missing, until: today }); await refuse(p.call("PATCH", `/api/accounts/${b.id}`, { do: "lapsed", on: today }), 409, /gave the patient until/);
});
test("a later deadline in the hospital's notice brings an account back", async () => {
  const p = await signUp(), a = await account(p, { bill: recent(300) }); expect((await get(p, a.id)).box).toBe("late"); const fix = { do: "fix", patient: "Jordan Sample", born: "1980-03-09", balanceCents: 234_000, firstBill: recent(300), insured: null, note: "", notice: addDays(today, 15) };
  await go(p, a.id, fix); expect(await get(p, a.id)).toMatchObject({ box: "ask", applyBy: addDays(today, 15), daysLeft: 15, stepsFrom: addDays(today, 16) }); await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { do: "passed" }), 409, /not run out/); await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { ...fix, notice: recent(301) }), 400, /before the first bill/);
});
test("only a link that exists can be recorded as sent, and a lost file of links can be downloaded again", async () => {
  const p = await signUp(), a = await account(p); await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { do: "asked", on: today }), 409, /Make a link first/); await refuse(p.call("PATCH", "/api/accounts", { do: "asked", on: today }), 409, /no links/);
  const token = await share(p, a.id), list = async () => (await p.get("/api/accounts?as=links")).text(); expect(await list()).toContain(token); await go(p, a.id, { do: "asked", on: today }); expect(await list()).not.toContain(token); expect(await get(p, a.id)).toMatchObject({ box: "asked", asked_on: today });
});
test("accounts from before this change: a link counts as sent only with something to show for it", async () => {
  const p = await signUp(), ids = { sent: (await account(p, {}, "One")).id, opened: (await account(p, {}, "Two")).id, said: (await account(p, {}, "Three")).id, phone: (await account(p, {}, "Four")).id }, who = new Browser(), d = db();
  await who.ok("POST", `/api/shared/${await share(p, ids.opened)}`, born); for (const b of [born, { do: "say", ...family }]) await who.ok("POST", `/api/shared/${await share(p, ids.said)}`, b); await share(p, ids.sent); await go(p, ids.sent, { do: "asked", on: today }); await go(p, ids.phone, { do: "phone", ...family });
  d.exec("drop table left_out"); for (const c of ["linked_on", "notice_until", "missing", "earlier"]) d.exec(`alter table placement drop column ${c}`); d.exec("alter table hospital drop column looked"); d.exec(readFileSync("migrations/0102_honest.sql", "utf8"));
  expect(await Promise.all(Object.values(ids).map(async (id) => (await get(p, id)).state))).toEqual(["linked", "asked", "asked", "asked"]); expect(await get(p, ids.sent)).toMatchObject({ linked_on: today, asked_on: null, earlier: "[]" });
});

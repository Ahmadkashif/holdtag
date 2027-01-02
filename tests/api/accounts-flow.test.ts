import { PDFDocument } from "pdf-lib";
import { describe, expect, it, test } from "vitest";
import { states } from "@/engine/data/states";
import { line } from "@/engine/data/poverty";
import { pdfLines } from "@/engine/pages";
import { policyWords } from "@/product/papers";
import { sampleForm } from "@/product/seed";
import { DECIDED, PAY, SENT } from "@/product/types";
import { db } from "@/server/db";
import { Browser, type Person, signUp, upload } from "./helpers";
import { account, agency, approved, BANDS, contact, family, file, hospital, policyFile, recent, share } from "./made";

const go = (p: Person, id: string, body: object) => p.ok("PATCH", `/api/accounts/${id}`, body), get = async (p: Person, id: string) => (await p.ok("GET", `/api/accounts/${id}`)).account;
const refuse = async (r: Promise<Response>, status: number, say: RegExp) => { const res = await r; expect([res.status, (await res.json()).error]).toEqual([status, expect.stringMatching(say)]); };
const words = async (r: Response) => (await pdfLines(new Uint8Array(await r.arrayBuffer()))).flat().join(" ");
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

test("a policy is read, and nothing is used until a person approves it", async () => {
  const p = await signUp(), h = (await p.ok("POST", "/api/hospitals", hospital())).hospital.id;
  await p.ok("PUT", "/api/agency", agency);
  const { hospital: row } = await p.ok("POST", `/api/hospitals/${h}/policy`, await policyFile()), reading = JSON.parse(row.reading);
  expect(reading.bands).toMatchObject([{ upTo: 200, off: 100, who: "all", page: 1 }, { upTo: 300, off: 60, who: "uninsured", page: 1 }]); expect(reading.window.days).toBe(240); expect(row.approved_at).toBeNull();
  await p.ok("POST", "/api/batches", file(1)); const [a] = (await p.ok("GET", "/api/accounts")).accounts; expect(a.box).toBe("fix");
  await refuse(p.post("/api/shares", { kind: "placement", id: a.id, do: "make" }), 409, /approve the policy/);
  await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { do: "phone", ...family }), 409, /no approved policy/);
  await p.ok("PUT", `/api/hospitals/${h}/policy`, { bands: BANDS, windowDays: 240 }); expect((await get(p, a.id)).box).toBe("ask");
  // A new file ends the old approval.
  expect((await p.ok("POST", `/api/hospitals/${h}/policy`, await policyFile())).hospital.approved_at).toBeNull(); expect((await get(p, a.id)).box).toBe("fix");
  await refuse(p.call("PUT", `/api/hospitals/${h}/policy`, { bands: BANDS, windowDays: 90 }), 400, /at least 240 days/);
  await refuse(p.call("PUT", `/api/hospitals/${h}/policy`, { bands: [], windowDays: 240 }), 400, /at least one line/);
});

test("a placement file: every line is added or named, twice is refused, and a file can be taken back", async () => {
  const p = await signUp(); await approved(p);
  const f = file(3); f.text += "\nA-9,No Birthday,,20,,Example General\nA-10,Far Example,1980-01-01,12,,Another Example Clinic";
  const out = await p.ok("POST", "/api/batches", f); expect([out.added, out.bad, out.hospitals]).toEqual([4, [{ line: 5, what: "The date of birth is missing or can't be read" }], ["Another Example Clinic"]]);
  await refuse(p.post("/api/batches", f), 400, /already here/);
  const { accounts } = await p.ok("GET", "/api/accounts"); expect(accounts.map((a: { box: string }) => a.box).sort()).toEqual(["ask", "ask", "ask", "fix"]);
  await go(p, accounts[1].id, { do: "decline" }).catch(() => {}); const used = accounts.find((a: { box: string }) => a.box === "ask"); await go(p, used.id, { do: "phone", ...family });
  await refuse(p.call("DELETE", `/api/batches/${out.batch.id}`), 409, /already been asked/);
  await p.ok("DELETE", `/api/batches/${out.batch.id}?sure=1`); expect((await p.ok("GET", "/api/accounts")).accounts).toHaveLength(0);
});

describe("a patient's link", () => {
  it("shows nothing before the date of birth, then takes answers, and the hold starts", async () => {
    const p = await signUp(), a = await account(p), token = await share(p, a.id), who = new Browser(), at = `/api/shared/${token}`; expect((await get(p, a.id)).box).toBe("linked");
    for (const body of [{ do: "say", ...family }, { do: "apply", ...contact }, { do: "no" }]) await refuse(who.post(at, body), 403, /date of birth/);
    expect((await who.get(`${at}/papers`)).status).toBe(403); await refuse(who.post(at, { do: "open", born: "1980-03-10" }), 403, /doesn't match/);
    await who.ok("POST", at, { do: "open", born: "1980-03-09" }); await refuse(who.post(at, { do: "apply", ...contact }), 409, /three questions/);
    await who.ok("POST", at, { do: "say", ...family }); await who.ok("POST", at, { do: "apply", ...contact });
    const row = await get(p, a.id), said = JSON.parse(row.answers); expect(row).toMatchObject({ box: "send", state: "answered", held_on: today }); expect(said).toMatchObject({ by: "patient", check: { band: { off: 100 }, left: 0 }, contact });
    await refuse(who.post(at, { do: "say", ...family }), 409, /locked/); await refuse(who.post(at, { do: "no" }), 409, /on its way/);
    expect(await words(await who.get(`${at}/papers`))).toMatch(/Signed by typing: Jordan Sample/);
    // Incomes stay out of the history.
    expect(JSON.stringify(db().prepare("select * from audit where workspace_id = ?").all(p.ws))).not.toMatch(/41000|41,000/);
  });
  it("stops guessing after six tries, and one link's cookie does not open another", async () => {
    const p = await signUp(), a = await account(p), b = await account(p, {}, "Example Second"), one = await share(p, a.id), two = await share(p, b.id), who = new Browser();
    await who.ok("POST", `/api/shared/${one}`, { do: "open", born: "1980-03-09" }); const cookie = [...who.cookies.values()][0]!; who.cookies.set(`patient_${two.slice(0, 8)}`, cookie);
    expect((await who.post(`/api/shared/${two}`, { do: "say", ...family })).status).toBe(403);
    const codes: number[] = []; for (let i = 0; i < 7; i++) codes.push((await new Browser().post(`/api/shared/${two}`, { do: "open", born: "1970-01-01" })).status); expect(codes).toEqual([403, 403, 403, 403, 403, 403, 429]);
  });
  it("lets a person decline, or say that the link is not for them", async () => {
    const p = await signUp(), a = await account(p), b = await account(p, {}, "Example Second"), who = new Browser(), one = await share(p, a.id), two = await share(p, b.id);
    await who.ok("POST", `/api/shared/${one}`, { do: "open", born: "1980-03-09" }); await who.ok("POST", `/api/shared/${one}`, { do: "no" }); expect(await get(p, a.id)).toMatchObject({ state: "declined", box: "checked" });
    await new Browser().ok("POST", `/api/shared/${two}`, { do: "wrong" }); expect((await get(p, b.id)).box).toBe("wrong"); await refuse(p.post("/api/shares", { kind: "placement", id: b.id, do: "renew" }), 409, /wrong person/);
  });
  it("needs the agency's own wording first", async () => { const p = await signUp(); await approved(p); await p.ok("POST", "/api/batches", file(1)); const [a] = (await p.ok("GET", "/api/accounts")).accounts; await refuse(p.post("/api/shares", { kind: "placement", id: a.id, do: "make" }), 409, /agency's details/); await refuse(p.post("/api/accounts"), 409, /agency's details/); });
  it("makes links for the whole pile as a file", async () => { const p = await signUp(); await approved(p); await p.ok("PUT", "/api/agency", agency); await p.ok("POST", "/api/batches", file(3)); const out = await p.ok("POST", "/api/accounts"); expect(out.count).toBe(3); expect(out.csv.match(/\/s\/[\w-]{22}/g)).toHaveLength(3); await refuse(p.post("/api/accounts"), 409, /No account is waiting/); });
});

// One ordinary family for every choice that a person can make.
describe("every choice, with an ordinary family", () => {
  test("every state", async () => {
    const p = await signUp(); await p.ok("PUT", "/api/agency", agency);
    for (const s of Object.keys(states)) {
      const a = await account(p, {}, `Example ${states[s]}`, s); await go(p, a.id, { do: "phone", ...family }); const said = JSON.parse((await get(p, a.id)).answers);
      const place = s === "AK" || s === "HI" ? s : "states"; expect([s, said.place, said.check.band.off, said.check.freeTo]).toEqual([s, place, 100, line(4, place) * 2]);
    }
  }, 60_000);
  test("every way to be paid, every kind of cover, and households of 1 to 10", async () => {
    const p = await signUp(), a = await account(p);
    for (const [pay, [, times]] of Object.entries(PAY)) for (const insured of [true, false]) for (let people = 1; people <= 10; people++) {
      await go(p, a.id, { do: "phone", people, paid: Math.floor((line(people) * 1.9) / times), pay, insured }); const said = JSON.parse((await get(p, a.id)).answers);
      expect([pay, insured, people, said.check.band?.off]).toEqual([pay, insured, people, 100]); expect(said.check.share).toBeGreaterThan(185);
    }
  });
  test("every way to send, and every decision", async () => {
    const p = await signUp();
    for (const how of Object.keys(SENT)) for (const what of Object.keys(DECIDED)) {
      const a = await account(p, {}, `Example ${how} ${what}`); await go(p, a.id, { do: "phone", ...family }); await go(p, a.id, { do: "apply", ...contact });
      if (what !== "withdrawn") await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { do: "decided", on: today, what, owedCents: 5000 }), 409, /papers were sent/);
      await go(p, a.id, { do: "sent", on: today, how }); await go(p, a.id, { do: "decided", on: today, what, owedCents: what === "part" ? 5000 : null });
      expect(await get(p, a.id)).toMatchObject({ state: what, sent_how: how, box: what === "free" ? "free" : "checked", owed_cents: what === "free" ? 0 : what === "part" ? 5000 : 234_000 });
      await go(p, a.id, { do: "undo" }); expect((await get(p, a.id)).state).toBe("sent"); await go(p, a.id, { do: "undo" }); expect((await get(p, a.id)).state).toBe("answered");
    }
  }, 60_000);
  test("non-profit or not, and every kind of patient on a line", async () => {
    const p = await signUp();
    for (const nonprofit of [true, false]) for (const who of ["all", "uninsured", "insured"]) for (const insured of [true, false]) {
      const id = (await p.ok("POST", "/api/hospitals", hospital({ name: `Example ${nonprofit} ${who} ${insured}`, nonprofit }))).hospital.id; await p.ok("PUT", `/api/hospitals/${id}/policy`, { bands: [{ upTo: 250, off: 100, who }], windowDays: 240 });
      const { batch } = await p.ok("POST", "/api/batches", file(1, `${nonprofit}${who}${insured}`, { hospital: `Example ${nonprofit} ${who} ${insured}` })), a = (await p.ok("GET", "/api/accounts")).accounts.find((x: { batch_id: string }) => x.batch_id === batch.id);
      expect(!!a.stepsFrom).toBe(nonprofit); await go(p, a.id, { do: "phone", ...family, insured }); const said = JSON.parse((await get(p, a.id)).answers); expect([who, insured, said.check.band?.off ?? null]).toEqual([who, insured, who === "all" || (who === "insured") === insured ? 100 : null]);
    }
  });
  test("nobody is ever told no", async () => {
    const p = await signUp(), a = await account(p);
    for (const paid of [0, 41_000, 80_000, 99_001, 400_000]) for (const insured of [true, false]) { await go(p, a.id, { do: "phone", ...family, paid, insured }); const text = policyWords(JSON.parse((await get(p, a.id)).answers)); expect(text).toMatch(/hospital/); expect(text).not.toMatch(/not (?:qualify|eligible)|won't|don't qualify|too (?:high|much)|unfortunately|denied/i); }
  });
});

test("late, quiet and mistaken accounts each have a way on", async () => {
  const p = await signUp(), late = await account(p, { bill: recent(300) }); expect((await get(p, late.id)).box).toBe("late");
  await go(p, late.id, { do: "passed" }); expect((await get(p, late.id)).box).toBe("unasked"); await go(p, late.id, { do: "again" }); await share(p, late.id); expect((await get(p, late.id)).box).toBe("linked"); await go(p, late.id, { do: "asked", on: today }); expect((await get(p, late.id)).box).toBe("asked");
  await go(p, late.id, { do: "silent" }); expect((await get(p, late.id)).box).toBe("checked");
  const b = await account(p, {}, "Example Second"); await refuse(p.call("PATCH", `/api/accounts/${b.id}`, { do: "passed" }), 409, /not run out/);
  await go(p, b.id, { do: "fix", patient: "Jordan Example", born: "1981-01-01", balanceCents: 100, firstBill: null, insured: null, note: "" }); expect((await get(p, b.id)).box).toBe("fix");
  await refuse(p.call("PATCH", `/api/accounts/${b.id}`, { do: "fix", patient: "J", born: "1981-01-01", balanceCents: 100, firstBill: "2999-01-01", insured: null, note: "" }), 400, /future/);
});

test("a decision for part of the bill must leave something owed", async () => {
  const p = await signUp(), a = await account(p); await go(p, a.id, { do: "phone", ...family }); await go(p, a.id, { do: "apply", ...contact }); await go(p, a.id, { do: "sent", on: today, how: "mail" });
  for (const owedCents of [null, 0, 234_000]) await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { do: "decided", on: today, what: "part", owedCents }), 400, /still owed/);
  await refuse(p.call("PATCH", `/api/accounts/${a.id}`, { do: "decided", on: "2999-01-01", what: "free" }), 400, /future/);
  const holds = await (await p.get("/api/accounts?as=holds")).text(); expect(holds).toContain("Example General-0");
});

test("the papers: our sheet, the hospital's own form, and the report without names", async () => {
  const p = await signUp(), a = await account(p); await refuse(p.get(`/api/accounts/${a.id}/papers`), 409, /hasn't answered/);
  await p.ok("POST", `/api/hospitals/${a.hospital}/form`, upload("form.pdf", new Uint8Array(await sampleForm("Example General"))));
  await go(p, a.id, { do: "phone", ...family }); await go(p, a.id, { do: "apply", ...contact });
  const sheet = await words(await p.get(`/api/accounts/${a.id}/papers`)); for (const w of ["Jordan Sample", "$41,000 a year", "free care", "not signed yet", "Two pay stubs", "Example Accounts Agency"]) expect(sheet).toContain(w);
  const f = (await PDFDocument.load(await (await p.get(`/api/accounts/${a.id}/papers?which=form`)).arrayBuffer())).getForm();
  expect(Object.fromEntries(f.getFields().map((x) => [x.getName(), f.getTextField(x.getName()).getText()]))).toEqual({ PatientName: "Jordan Sample", DateofBirth: "March 9, 1980", AccountNumber: "Example General-0", Phone: contact.phone, StreetAddress: contact.address, HouseholdSize: "4", MonthlyGrossIncome: "$3,417", Insurance: "No" });
  const report = await words(await p.get(`/api/hospitals/${a.hospital}/report`)); expect(report).toContain("Example General-0"); expect(report).toMatch(/On hold now +1/); expect(report).not.toMatch(/Jordan|41,000/);
  const sheet2 = await (await p.get(`/api/hospitals/${a.hospital}/report?as=csv`)).text(); expect(sheet2).toContain("Example General-0"); expect(sheet2).not.toMatch(/Jordan|41,000/);
  await refuse(p.call("DELETE", `/api/hospitals/${a.hospital}`), 409, /has accounts/);
});

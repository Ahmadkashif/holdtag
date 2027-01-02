// Everything that can happen to an account. Routes, the patient's link and the sample all go through here.
import { addDays, check, gate } from "../engine/check.ts";
import { guess, readRows, table, type Column } from "../engine/placements.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { assertRoom } from "../server/plans.ts";
import type { Workspace } from "../server/workspace.ts";
import { today } from "../server/zone.ts";
import { assertCanDelete } from "./finished.ts";
import { FILE, keepAccount } from "./kept.ts";
import { getHospital, listHospitals, placeOf, policyOf, type Desk } from "./hospitals.ts";
import { type AgencyRow, type Answers, type Apply, type BatchRow, type Box, type Earlier, HELD, type HospitalRow, type LeftRow, type Missing, OPEN, type Move, type NewAgency, PAY, type PlacementRow, type Say, type Sorted, type State } from "./types.ts";

const NAME = "That account", QUIET = 30;
export const getAccount = (ws: Pick<Desk, "data">, id: string) => ws.data.get<PlacementRow>("placement", id, NAME);
export const answersOf = (p: PlacementRow) => (p.answers ? (JSON.parse(p.answers) as Answers) : null);
export const agencyOf = (ws: Pick<Desk, "data">) => ws.data.list<AgencyRow>("agency", { limit: 1 })[0] ?? null;
export function setAgency(ws: Desk, g: NewAgency): AgencyRow {
  const old = agencyOf(ws), row = { sender: g.sender, full_name: g.fullName, phone: g.phone, email: g.email, address: g.address, wording: g.wording };
  const now = old ? ws.data.update<AgencyRow>("agency", old.id, row) : ws.data.insert<AgencyRow>("agency", row);
  ws.record("agency.changed", g.fullName, old && { ...g, sender: old.sender, fullName: old.full_name, phone: old.phone, email: old.email, address: old.address, wording: old.wording }, g); return now;
}

/** The stored answers beside the policy as it is now. An account that has applied keeps the policy it applied under. */
export function fresh(p: PlacementRow, h: HospitalRow): Answers | null {
  const a = answersOf(p), policy = policyOf(h), place = placeOf(h);
  return a && policy ? { ...a, check: check(policy, a.family, p.balance_cents, place), policy, place } : a;
}
/** The same answers, saved against the policy of today. */
const relaid = (p: PlacementRow, h: HospitalRow): Partial<PlacementRow> => (p.answers ? { answers: JSON.stringify(fresh(p, h)) } : {});
const offOf = (a: Answers | null) => a?.check.band?.off ?? 0;
/** Which pile an account belongs in today. */
export function sort(p: PlacementRow, h: HospitalRow, on: string): Sorted {
  const g = gate(p.first_bill, policyOf(h), !!h.nonprofit, on, p.notice_until), asked = p.state === "asked";
  const again = asked && !!p.asked_on && addDays(p.asked_on, QUIET) <= on;
  const better = ["asked", "silent", "declined", "withdrawn", "no", "part"].includes(p.state) && offOf(fresh(p, h)) > offOf(answersOf(p));
  const box: Box = p.state === "answered" || p.state === "missing" ? "send" : p.state === "sent" ? "waiting" : p.state === "free" ? "free" : p.state === "wrong" ? "wrong" : p.state === "linked" ? "linked" : better && OPEN.includes(p.state) && g.gate === "ask" ? "ask" : asked ? (p.answers ? "told" : "asked") : p.state === "passed" ? "unasked"
    : p.state !== "new" ? "checked" : g.gate === "nopolicy" || g.gate === "undated" ? "fix" : g.gate === "late" ? "late" : "ask";
  return { ...p, ...g, box, again, better };
}
export function sorted(ws: Pick<Desk, "id" | "data">): (Sorted & { hospital: string; approved: boolean })[] {
  const hs = new Map(listHospitals(ws).map((h) => [h.id, h])), on = today(ws);
  return (db().prepare("select * from placement where workspace_id = ? order by created_at desc, ref").all(ws.id) as PlacementRow[]).map((p) => { const h = hs.get(p.hospital_id)!; return { ...sort(p, h, on), hospital: h.name, approved: !!h.approved_at }; });
}

/** Lines of the files that were not added. One whose account came in later is no longer missing. */
export function leftOut(ws: Pick<Desk, "id" | "data">): (LeftRow & { file: string })[] {
  const names = new Map(listHospitals(ws).map((h) => [h.name.toLowerCase(), h.id])), here = db().prepare("select 1 from placement where workspace_id = ? and hospital_id = ? and ref = ?");
  const rows = db().prepare("select l.*, b.name file from left_out l join batch b on b.id = l.batch_id where l.workspace_id = ? order by b.created_at desc, l.line").all(ws.id) as (LeftRow & { file: string })[];
  return rows.map((r) => ({ ...r, hospital_id: r.hospital_id ?? names.get(r.hospital.toLowerCase()) ?? null })).filter((r) => r.twice || !r.ref || !r.hospital_id || !here.get(ws.id, r.hospital_id, r.ref));
}

/** Adds a placement file. A hospital we haven't seen is added too, and its accounts wait until its policy is approved. */
export function addBatch(ws: Desk, name: string, text: string, given: Partial<Record<Column, number>>, hospitalId?: string) {
  const rows = table(text); if (rows.length < 2) throw new Oops(400, "That file has no accounts in it.");
  const map = { ...(Object.keys(given).length ? given : guess(rows[0]!)) };
  for (const c of ["ref", "patient", "born", "balance"] as const) if (map[c] === undefined) throw new Oops(400, "Choose the columns for the account number, name, date of birth and balance.");
  const one = hospitalId ? getHospital(ws, hospitalId) : null; if (one) delete map.hospital;
  if (!one && map.hospital === undefined) throw new Oops(400, "Choose the hospital, or the column that names it.");
  const { good, bad } = readRows(rows, map, today(ws));
  const known = new Map(listHospitals(ws).map((h) => [h.name.toLowerCase(), h.id]));
  return db().transaction(() => {
    const seen = db().prepare("select 1 from placement where workspace_id = ? and hospital_id = ? and ref = ?"), twice: string[] = [], added: string[] = [];
    const ready = good.flatMap((r) => {
      const key = r.hospital.toLowerCase(); let id = one?.id ?? known.get(key);
      if (!id) { id = ws.data.insert<HospitalRow>("hospital", { name: r.hospital }).id; known.set(key, id); added.push(r.hospital); }
      if (seen.get(ws.id, id, r.ref)) { twice.push(r.ref); return []; }
      return [{ ...r, hospitalId: id }];
    });
    if (!ready.length) throw new Oops(400, twice.length ? "Every account in this file is already here." : `No account in this file could be read. ${bad[0] ? `Line ${bad[0].line}: ${bad[0].what}.` : ""}`);
    assertRoom(ws.id, "accounts", { adding: ready.length });
    const batch = ws.data.insert<BatchRow>("batch", { name, accounts: ready.length, created_by: ws.userName });
    for (const r of ready) ws.data.insert("placement", { batch_id: batch.id, hospital_id: r.hospitalId, ref: r.ref, patient: r.patient, born: r.born, balance_cents: r.balanceCents, first_bill: r.firstBill, insured: r.insured, notice_until: r.notice });
    for (const b of bad) ws.data.insert("left_out", { batch_id: batch.id, hospital_id: one?.id ?? known.get(b.hospital.toLowerCase()) ?? null, hospital: one?.name ?? b.hospital, line: b.line, ref: b.ref, twice: b.twice, what: b.what });
    ws.record("file.added", name, undefined, `${ready.length} accounts${bad.length ? `, ${bad.length} lines left out` : ""}`);
    return { batch, added: ready.length, bad: bad.map(({ line, what }) => ({ line, what })), twice: twice.length, hospitals: added };
  })();
}
/** When the first of its accounts was finished. Deleting the file would take that record along. */
export const batchDone = (ws: Pick<Desk, "id">, id: string) => db().prepare("select min(finished_at) finished_at from placement where workspace_id = ? and batch_id = ?").get(ws.id, id) as { finished_at: string | null };
export function removeBatch(ws: Desk & Pick<Workspace, "role">, id: string, sure = false) {
  const b = ws.data.get<BatchRow>("batch", id, "That file"), used = (db().prepare("select count(*) n from placement where workspace_id = ? and batch_id = ? and state <> 'new'").get(ws.id, id) as { n: number }).n;
  assertCanDelete(ws, batchDone(ws, id), FILE);
  if (used && !sure) throw new Oops(409, `${used} of these accounts have a link or have already been asked. Deleting them deletes that record too.`, "used");
  // Names, birthdays and incomes go with the file, as the privacy page says.
  const done = db().prepare("select ref, state, asked_on, held_on, sent_on, sent_how, decided_on, owed_cents from placement where workspace_id = ? and batch_id = ? and finished_at is not null order by ref").all(ws.id, id);
  db().prepare("delete from share where workspace_id = ? and kind = 'placement' and record_id in (select id from placement where workspace_id = ? and batch_id = ?)").run(ws.id, ws.id, id);
  ws.data.remove("batch", id); ws.record("file.deleted", b.name, done.length ? { accounts: b.accounts, finished: done } : `${b.accounts} accounts`);
}

const can = (p: PlacementRow, from: State[], what: string) => { if (!from.includes(p.state)) throw new Oops(409, `${what} This account has moved on. Reload the page.`, "moved"); };

/** Lays the answers beside the approved policy. Used for the link and for a phone call. */
export function answersFor(h: HospitalRow, p: PlacementRow, say: Say, by: string): Answers {
  const policy = policyOf(h); if (!policy) throw new Oops(409, "This hospital has no approved policy yet.");
  const family = { people: say.people, income: Math.round(say.paid * PAY[say.pay][1]), insured: say.insured }, place = placeOf(h);
  return { family, pay: say.pay, paid: say.paid, check: check(policy, family, p.balance_cents, place), policy, place, by };
}
/** The change that puts the hold on. */
export function applying(h: HospitalRow, p: PlacementRow, contact: Apply, on: string): Partial<PlacementRow> {
  const a = fresh(p, h); if (!a) throw new Oops(409, "Answer the three questions first.");
  can(p, OPEN, "An application is already on its way."); 
  return { state: "answered", answers: JSON.stringify({ ...a, contact }), answered_at: new Date().toISOString(), held_on: on };
}
export function saying(h: HospitalRow, p: PlacementRow, say: Say, by: string, on: string): Partial<PlacementRow> {
  can(p, OPEN, "The answers are locked because an application is on its way.");
  return { answers: JSON.stringify(answersFor(h, p, say, by)), ...(p.state === "asked" ? {} : { state: "asked", asked_on: on, asked_how: by === "patient" ? "link" : "phone" }) };
}
/** The patient doesn't want to apply. Saying so means that someone asked. */
export function declining(h: HospitalRow, p: PlacementRow, how: "link" | "phone", on: string): Partial<PlacementRow> {
  can(p, OPEN, "");
  return { state: "declined", ...relaid(p, h), ...(p.asked_on ? {} : { asked_on: on, asked_how: how }) };
}
export const missingOf = (p: PlacementRow) => (p.missing ? (JSON.parse(p.missing) as Missing) : null);
export const earlierOf = (p: PlacementRow) => JSON.parse(p.earlier) as Earlier[];
const hasLink = (ws: Pick<Desk, "id">, id: string) => !!db().prepare("select 1 from share where workspace_id = ? and kind = 'placement' and record_id = ? and off_at is null").get(ws.id, id);

const changes = (p: PlacementRow, change: Partial<PlacementRow>) => Object.entries(change).some(([k, v]) => p[k as keyof PlacementRow] !== v);
export function move(ws: Desk, id: string, m: Move): PlacementRow {
  const p = getAccount(ws, id), h = getHospital(ws, p.hospital_id), on = today(ws), better = sort(p, h, on).better;
  const save = (change: Partial<PlacementRow>, action: string, before: unknown = p.state === "new" ? undefined : p.state, after?: unknown) => { if (m.do === "fix" ? changes(p, change) : p.finished_at && ["phone", "again", "undo", "asked"].includes(m.do)) keepAccount(ws, p); const row = ws.data.update<PlacementRow>("placement", id, change); ws.record(action, `${p.ref}, ${p.patient}`, before, after); return row; };
  // Today is always taken: after a move to a zone further west, a day saved this evening can still be to come.
  const past = (d: string, floor: string | null) => { if (d > on) throw new Oops(400, "That day is in the future."); if (floor && d < floor && d !== on) throw new Oops(400, "That day is before the step that came first."); };
  switch (m.do) {
    case "phone": return save(saying(h, p, m, ws.userName, on), "account.asked", undefined, "By phone");
    case "apply": return save(applying(h, p, m, on), "account.held");
    case "asked": {
      // Only a link that exists can have been sent. Asking again counts when the policy lists more than it did.
      can(p, better ? OPEN : OPEN.filter((s) => s !== "asked"), ""); if (p.state !== "linked" && !hasLink(ws, id)) throw new Oops(409, "Make a link first."); past(m.on, p.linked_on);
      return save({ state: "asked", asked_on: m.on, asked_how: "link", ...relaid(p, h) }, "account.asked", undefined, { by: "Link", on: m.on });
    }
    case "decline": can(p, better ? OPEN : OPEN.filter((s) => s !== "declined"), ""); return save(declining(h, p, "phone", on), "account.declined");
    case "silent": can(p, better ? ["asked", "silent"] : ["asked"], ""); return save({ state: "silent", ...relaid(p, h) }, "account.silent");
    case "passed": can(p, ["new"], ""); if (sort(p, h, on).box !== "late") throw new Oops(409, "The time to apply has not run out."); return save({ state: "passed" }, "account.passed");
    case "again": can(p, ["linked", "asked", "silent", "wrong", "declined", "passed"], ""); return save({ state: "new", linked_on: null, asked_on: null, asked_how: null, answers: null }, "account.reopened");
    case "sent": {
      can(p, ["answered", "missing"], ""); const need = p.state === "missing" ? missingOf(p)! : null; past(m.on, need?.on ?? p.held_on);
      return save({ state: "sent", sent_on: m.on, sent_how: m.how, ...(need ? { missing: null, earlier: JSON.stringify([...earlierOf(p), { what: "missing", on: need.on, owed: null, sentOn: p.sent_on!, sentHow: p.sent_how!, missing: need } satisfies Earlier]) } : {}) }, "account.sent", undefined, { on: m.on, how: m.how });
    }
    case "missing": {
      can(p, ["sent"], ""); past(m.on, p.sent_on); if (m.until < m.on) throw new Oops(400, "The last day to send them is before the day the hospital asked.");
      return save({ state: "missing", missing: JSON.stringify({ on: m.on, papers: m.papers, until: m.until } satisfies Missing) }, "account.missing", undefined, { on: m.on, until: m.until });
    }
    case "lapsed": {
      can(p, ["missing"], ""); const need = missingOf(p)!; past(m.on, need.on); if (m.on <= need.until) throw new Oops(409, `The hospital gave the patient until ${need.until}. Keep the hold until that day is over.`);
      return save({ state: "lapsed", decided_on: m.on, owed_cents: p.balance_cents }, "account.lapsed", undefined, { on: m.on });
    }
    case "appeal": {
      can(p, ["no", "part", "lapsed"], ""); past(m.on, p.decided_on);
      const was: Earlier = { what: p.state as Earlier["what"], on: p.decided_on!, owed: p.owed_cents, sentOn: p.sent_on!, sentHow: p.sent_how!, missing: missingOf(p) };
      return save({ state: "sent", sent_on: m.on, sent_how: m.how, decided_on: null, owed_cents: null, missing: null, earlier: JSON.stringify([...earlierOf(p), was]) }, "account.appealed", undefined, { on: m.on, how: m.how });
    }
    case "decided": {
      can(p, m.what === "withdrawn" ? HELD : ["sent", "missing"], "Record that the papers were sent first."); past(m.on, (p.state === "missing" ? missingOf(p)!.on : p.sent_on) ?? p.held_on);
      if (m.what === "part" && (m.owedCents === null || m.owedCents < 1 || m.owedCents >= p.balance_cents)) throw new Oops(400, "Give what is still owed. It must be less than the balance and more than zero.");
      return save({ state: m.what, decided_on: m.on, owed_cents: m.what === "free" ? 0 : m.what === "part" ? m.owedCents : p.balance_cents }, "account.decided", undefined, { on: m.on, what: m.what, owedCents: m.owedCents });
    }
    case "undo": {
      const before = earlierOf(p), last = before.pop();
      if (p.state === "sent" && last) return save({ state: last.what, sent_on: last.sentOn, sent_how: last.sentHow, missing: last.missing && JSON.stringify(last.missing), earlier: JSON.stringify(before), ...(last.what === "missing" ? {} : { decided_on: last.on, owed_cents: last.owed }) }, "account.undone", { state: "sent", on: p.sent_on, how: p.sent_how });
      if (p.state === "missing") return save({ state: "sent", missing: null }, "account.undone", { state: "missing", ...missingOf(p)!, papers: undefined });
      if (p.state === "sent") return save({ state: "answered", sent_on: null, sent_how: null }, "account.undone", { state: "sent", on: p.sent_on, how: p.sent_how });
      if (["free", "part", "no", "withdrawn", "lapsed"].includes(p.state)) return save({ state: p.missing ? "missing" : p.sent_on ? "sent" : "answered", decided_on: null, owed_cents: null }, "account.undone", { state: p.state, on: p.decided_on, owedCents: p.owed_cents });
      throw new Oops(409, "There is nothing to undo here.");
    }
    case "fix": {
      if (m.born >= on) throw new Oops(400, "Check the date of birth."); if (m.firstBill && m.firstBill !== p.first_bill && m.firstBill > on) throw new Oops(400, "The first bill can't be in the future.");
      if (m.notice && m.firstBill && m.notice < m.firstBill) throw new Oops(400, "The notice's deadline is before the first bill."); const said = answersOf(p);
      const money = m.balanceCents !== p.balance_cents || m.insured !== (p.insured === null ? null : !!p.insured);
      if (money && !OPEN.includes(p.state)) throw new Oops(409, "The balance is locked because an application is on its way.");
      return save({ patient: m.patient, born: m.born, balance_cents: m.balanceCents, first_bill: m.firstBill, insured: m.insured === null ? null : Number(m.insured), note: m.note, ...(m.notice === undefined ? {} : { notice_until: m.notice }), ...(said && m.balanceCents !== p.balance_cents ? { answers: JSON.stringify({ ...said, check: check(said.policy, said.family, m.balanceCents, said.place) }) } : {}) }, "account.changed", { balance: p.balance_cents, firstBill: p.first_bill, notice: p.notice_until }, { balance: m.balanceCents, firstBill: m.firstBill, notice: m.notice });
    }
  }
}

/** Called before a link is made. A link needs an approved policy and the agency's own wording. */
export function readyForLink(ws: Pick<Desk, "data">, id: string) {
  const p = getAccount(ws, id), h = getHospital(ws, p.hospital_id);
  if (!agencyOf(ws)) throw new Oops(409, "First add your agency's details and wording in Settings.", "no_agency");
  if (!policyOf(h)) throw new Oops(409, `First approve the policy of ${h.name}.`, "no_policy");
  if (p.state === "wrong") throw new Oops(409, "This link reached the wrong person. Check the contact details, then reopen the account.");
}
/** A link was made. Nobody has been asked until it is sent, and that is recorded on its own. */
export function linked(ws: Desk, id: string) {
  const p = getAccount(ws, id), h = getHospital(ws, p.hospital_id), on = today(ws); if (!["new", "silent", "passed", "declined"].includes(p.state) && !(p.state === "asked" && sort(p, h, on).better)) return;
  if (p.finished_at) keepAccount(ws, p); ws.data.update("placement", id, { state: "linked", linked_on: on, ...relaid(p, h) });
}

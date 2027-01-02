import { problems } from "../engine/check.ts";
import { CannotRead, pdfPages } from "../engine/pages.ts";
import { type Note, readPolicy, type Reading } from "../engine/read.ts";
import type { Band, Place, Policy } from "../engine/types.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, fileInUse, readFile, saveFile } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { formFields } from "./fill.ts";
import { assertCanDelete } from "./finished.ts";
import { HOSPITAL, keepForm, keepPolicy, pastPapers } from "./kept.ts";
import type { HospitalRow, NewHospital } from "./types.ts";

export type Desk = { id: string; userId: string | null; userName: string; data: Scoped; record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void };
const NAME = "That hospital";
export const getHospital = (ws: Pick<Desk, "data">, id: string) => ws.data.get<HospitalRow>("hospital", id, NAME);
export const listHospitals = (ws: Pick<Desk, "data">) => ws.data.list<HospitalRow>("hospital", { order: "name", limit: 5000 });
export const bandsOf = (h: HospitalRow) => JSON.parse(h.bands) as Band[];
export const readingOf = (h: HospitalRow) => (h.reading ? (JSON.parse(h.reading) as Reading) : null);
/** What the reader left out of the lines. Empty for a policy that was typed in. */
export const notesOf = (h: HospitalRow): Note[] => readingOf(h)?.notes ?? [];
export const lookedOf = (h: HospitalRow) => JSON.parse(h.looked) as string[];
/** Only a policy that a person approved is ever used, and only with the state, because Alaska and Hawaii have their own guidelines. */
export const policyOf = (h: HospitalRow): Policy | null => (h.approved_at && h.state ? { bands: bandsOf(h), windowDays: h.window_days } : null);
export const placeOf = (h: Pick<HospitalRow, "state">): Place => (h.state === "AK" || h.state === "HI" ? h.state : "states");

const columns = (g: NewHospital) => ({ name: g.name, state: g.state, nonprofit: g.nonprofit, phone: g.phone, email: g.email, address: g.address, papers: g.papers });
const clear = (ws: Desk, name: string, but?: string) => { if (listHospitals(ws).some((h) => h.id !== but && h.name.toLowerCase() === name.toLowerCase())) throw new Oops(409, "You already have a hospital with that name."); };
export function addHospital(ws: Desk, g: NewHospital): HospitalRow {
  clear(ws, g.name);
  const h = ws.data.insert<HospitalRow>("hospital", columns(g)); ws.record("hospital.added", h.name); return h;
}
export function changeHospital(ws: Desk, id: string, g: NewHospital): HospitalRow {
  const old = getHospital(ws, id); clear(ws, g.name, id); if (old.approved_at && old.state && !g.state) throw new Oops(409, "Choose the hospital's state. Its approved policy needs it.");
  const h = ws.data.update<HospitalRow>("hospital", id, columns(g)); ws.record("hospital.changed", h.name, columns({ ...old, nonprofit: !!old.nonprofit }), columns(g)); return h;
}
/** Deletes a file that nothing holds any more. */
const drop = (ws: Desk, id: string | null) => { if (id && !fileInUse(ws.id, id)) try { deleteFile(ws.id, id); } catch { /* already gone */ } };
export function removeHospital(ws: Desk & Pick<Workspace, "role">, id: string) {
  const h = getHospital(ws, id);
  if (ws.data.list("placement", { where: { hospital_id: id }, limit: 1 }).length) throw new Oops(409, "This hospital has accounts. Delete its placement files first.");
  assertCanDelete(ws, h, HOSPITAL);
  const files = [h.policy_file, h.form_file, ...pastPapers(ws, id).map((p) => p.file_id)];
  ws.data.remove("hospital", id); for (const f of files) drop(ws, f);
  ws.record("hospital.deleted", h.name, { ...columns({ ...h, nonprofit: !!h.nonprofit }), bands: bandsOf(h), days: h.window_days, approved_by: h.approved_by, approved_at: h.approved_at });
}

/** Stores the policy and reads it. The old approval ends, because it was for the old file. */
export async function setPolicy(ws: Desk, id: string, file: File | { name: string; bytes: Uint8Array }): Promise<HospitalRow> {
  const h = getHospital(ws, id), bytes = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : file.bytes;
  const f = await saveFile(ws.id, ws.userId, { name: file.name, bytes }, ["application/pdf"]);
  let reading: Reading | null = null;
  try { const pages = await pdfPages(new Uint8Array(bytes)); reading = readPolicy(pages.lines, pages); } catch (e) { if (!(e instanceof CannotRead)) { drop(ws, f.id); throw e; } }
  keepPolicy(ws, h);
  const row = ws.data.update<HospitalRow>("hospital", id, { policy_file: f.id, reading, looked: "[]", approved_by: null, approved_at: null, ...(reading?.window ? { window_days: reading.window.days } : {}) });
  drop(ws, h.policy_file); ws.record("policy.added", h.name, h.approved_at ? { bands: bandsOf(h), days: h.window_days, approved_by: h.approved_by, approved_at: h.approved_at } : undefined, f.name);
  return row;
}
export function approvePolicy(ws: Desk, id: string, bands: Band[], windowDays: number, { looked = [] as string[], state = "" } = {}): HospitalRow {
  const h = getHospital(ws, id), wrong = problems(bands), place = h.state || state;
  if (!place) throw new Oops(409, "Choose the hospital's state first. Alaska and Hawaii have their own poverty guidelines.");
  const seen = [...new Set([...lookedOf(h), ...looked])], unseen = notesOf(h).filter((n) => !seen.includes(n.id));
  if (unseen.length) throw new Oops(400, `Look at these in the policy first, and tick each one: ${unseen.map((n) => n.say).join(" ")}`);
  if (wrong.length) throw new Oops(400, wrong.join(" "));
  if (h.nonprofit && windowDays < 240) throw new Oops(400, "A non-profit hospital must take applications for at least 240 days from the first bill.");
  const sorted = [...bands].sort((a, b) => a.upTo - b.upTo || a.who.localeCompare(b.who));
  if (h.approved_at && (JSON.stringify(sorted) !== h.bands || windowDays !== h.window_days)) keepPolicy(ws, h);
  const row = ws.data.update<HospitalRow>("hospital", id, { bands: JSON.stringify(sorted), window_days: windowDays, state: place, looked: JSON.stringify(seen.filter((s) => notesOf(h).some((n) => n.id === s))), approved_by: ws.userName, approved_at: new Date().toISOString() });
  ws.record("policy.approved", h.name, h.approved_at ? { bands: bandsOf(h), days: h.window_days, approved_by: h.approved_by, approved_at: h.approved_at } : undefined, { bands: sorted, days: windowDays, ...(h.state ? {} : { state: place }), ...(notesOf(h).length ? { looked: notesOf(h).map((n) => n.say) } : {}) });
  return row;
}

export async function setForm(ws: Desk, id: string, file: File | { name: string; bytes: Uint8Array }): Promise<HospitalRow> {
  const h = getHospital(ws, id), bytes = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : file.bytes;
  const f = await saveFile(ws.id, ws.userId, { name: file.name, bytes }, ["application/pdf"]);
  try {
    const { map } = await formFields(bytes);
    keepForm(ws, h);
    const row = ws.data.update<HospitalRow>("hospital", id, { form_file: f.id, form_map: JSON.stringify(map) });
    drop(ws, h.form_file); ws.record("form.added", h.name, undefined, f.name); return row;
  } catch (e) { drop(ws, f.id); throw e; }
}
export function setFormMap(ws: Desk, id: string, map: Record<string, string>): HospitalRow {
  const h = getHospital(ws, id); if (!h.form_file) throw new Oops(409, "Add the hospital's form first.");
  const row = ws.data.update<HospitalRow>("hospital", id, { form_map: JSON.stringify(map) }); ws.record("form.matched", h.name); return row;
}
export function removeForm(ws: Desk, id: string) { const h = getHospital(ws, id); keepForm(ws, h); ws.data.update("hospital", id, { form_file: null, form_map: null }); drop(ws, h.form_file); ws.record("form.removed", h.name); }
export const formOf = (ws: { id: string }, h: HospitalRow) => (h.form_file ? { bytes: new Uint8Array(readFile(ws.id, h.form_file).data), map: JSON.parse(h.form_map ?? "{}") as Record<string, string> } : null);

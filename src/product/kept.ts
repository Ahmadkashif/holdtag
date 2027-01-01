// What stays when someone takes a step back, corrects an account or replaces a hospital's paper.
import type { Scoped } from "../server/scoped.ts";
import type { HospitalRow, PlacementRow } from "./types.ts";

export const FILE = "A patient in this file has applied, or an account in it was closed.", HOSPITAL = "This hospital's policy was approved.";
type Desk = { data: Scoped; userName: string };
type PastAccount = { id: string; placement_id: string; was: string; by_name: string; created_at: string };
export type PastPaper = { id: string; hospital_id: string; kind: "policy" | "form"; file_id: string | null; bands: string | null; window_days: number | null; approved_by: string | null; approved_at: string | null; by_name: string; created_at: string };

export const keepAccount = (ws: Desk, p: PlacementRow) => { ws.data.insert("past_account", { placement_id: p.id, was: JSON.stringify(p), by_name: ws.userName }); };
/** Newest first. */
export const pastAccounts = (ws: Pick<Desk, "data">, id: string) => ws.data.list<PastAccount>("past_account", { where: { placement_id: id }, desc: true }).map((r) => ({ id: r.id, by: r.by_name, at: r.created_at, was: JSON.parse(r.was) as PlacementRow }));

export function keepPolicy(ws: Desk, h: HospitalRow) { if (h.approved_at) ws.data.insert("past_paper", { hospital_id: h.id, kind: "policy", file_id: h.policy_file, bands: h.bands, window_days: h.window_days, approved_by: h.approved_by, approved_at: h.approved_at, by_name: ws.userName }); }
/** The form may have been filled in and sent, so it stays once the hospital's policy was approved. */
export function keepForm(ws: Desk, h: HospitalRow) { if (h.form_file && h.finished_at) ws.data.insert("past_paper", { hospital_id: h.id, kind: "form", file_id: h.form_file, by_name: ws.userName }); }
export const pastPapers = (ws: Pick<Desk, "data">, id: string) => ws.data.list<PastPaper>("past_paper", { where: { hospital_id: id }, desc: true });

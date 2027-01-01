import { z } from "zod";
import { states } from "../engine/data/states.ts";
import type { Pay } from "./choices.ts";
import type { Check, Gate } from "../engine/check.ts";
import type { Band, Family, Policy } from "../engine/types.ts";

export { DECIDED, PAY, SENT, type Pay } from "./choices.ts";
export type State = "new" | "asked" | "answered" | "sent" | "free" | "part" | "no" | "withdrawn" | "declined" | "silent" | "passed" | "wrong";
export type Box = "ask" | "asked" | "send" | "waiting" | "fix" | "late" | "checked" | "free" | "wrong";
export const BOX: Record<Box, { name: string; say: string }> = {
  ask: { name: "Ask first", say: "The hospital still takes applications. Ask these patients about their income before anyone asks for money." },
  asked: { name: "Asked, no answer yet", say: "These patients have a link. Ask again if it stays quiet." },
  send: { name: "Send to the hospital", say: "On hold. The patient has applied, and the hospital needs the papers." },
  waiting: { name: "Waiting for the hospital", say: "On hold until the hospital decides." },
  fix: { name: "Something is missing", say: "The hospital has no approved policy, or the date of the first bill is not known." },
  late: { name: "Past the time to apply", say: "The listed time has run out. Many hospitals still take an application, so it can be worth asking." },
  checked: { name: "Checked", say: "Asked and answered, with the record to show it." },
  free: { name: "Closed, nothing owed", say: "The hospital took the whole bill off." },
  wrong: { name: "Not the patient", say: "Someone told us that the link reached the wrong person. Check the contact details." },
};
export const HELD: State[] = ["answered", "sent"];
export const SAID: Record<State, string> = { new: "Not asked yet", asked: "No answer yet", answered: "Applied, on hold", sent: "With the hospital, on hold", free: "Hospital took the whole bill off", part: "Hospital took part of the bill off", no: "Hospital did not approve it", withdrawn: "Patient took the application back", declined: "Patient chose not to apply", silent: "Asked, no answer", passed: "Past the time to apply", wrong: "Reached the wrong person" };

export type AgencyRow = { id: string; sender: string; full_name: string; phone: string; email: string; address: string; wording: string };
export type HospitalRow = { id: string; name: string; state: string; nonprofit: number; phone: string; email: string; address: string; papers: string; policy_file: string | null; reading: string | null; bands: string; window_days: number; approved_by: string | null; approved_at: string | null; form_file: string | null; form_map: string | null; finished_at: string | null; created_at: string; updated_at: string };
export type BatchRow = { id: string; name: string; accounts: number; created_at: string };
export type PlacementRow = { id: string; batch_id: string | null; hospital_id: string; ref: string; patient: string; born: string; balance_cents: number; first_bill: string | null; insured: number | null; state: State; asked_on: string | null; asked_how: string | null; answers: string | null; answered_at: string | null; held_on: string | null; sent_on: string | null; sent_how: string | null; decided_on: string | null; owed_cents: number | null; note: string; finished_at: string | null; created_at: string; updated_at: string };
/** Kept with the account, so it can be shown later what was asked and against which policy. */
export type Answers = { family: Family; pay: Pay; paid: number; check: Check; policy: Policy; place: "states" | "AK" | "HI"; contact?: { phone: string; address: string; signed: string }; by: string };
export type Sorted = PlacementRow & { box: Box; gate: Gate; applyBy: string | null; stepsFrom: string | null; daysLeft: number | null; again: boolean };


const text = (max: number, need?: string) => (need ? z.string().trim().min(1, need).max(max) : z.string().trim().max(max).default(""));
const mail = z.union([z.literal(""), z.email("Check the email address").max(200)]).default("");
export const NewAgency = z.object({ sender: text(80, "Say who the link is from"), fullName: text(120, "Give your agency's full name"), phone: text(40, "Give a phone number"), email: mail, address: text(300), wording: z.string().trim().min(20, "Add the wording your lawyer gave you").max(4000) });
export type NewAgency = z.infer<typeof NewAgency>;
export const NewHospital = z.object({ name: text(160, "Give the hospital's name"), state: z.string().refine((s) => s === "" || s in states, "Choose a state").default(""), nonprofit: z.boolean().default(true), phone: text(40), email: mail, address: text(300), papers: text(1000) });
export type NewHospital = z.infer<typeof NewHospital>;
export const BandIn = z.object({ upTo: z.number().min(1, "The income limit must be over 0%").max(1000), off: z.number().min(1, "The discount must be from 1% to 100%").max(100), who: z.enum(["all", "uninsured", "insured"]) });
export const Approve = z.object({ bands: z.array(BandIn).max(40) as z.ZodType<Band[]>, windowDays: z.number().int().min(30).max(3650) });
export const Say = z.object({ people: z.number().int().min(1, "Count at least one person").max(30), paid: z.number().min(0, "Income can't be below zero").max(10_000_000), pay: z.enum(["year", "month", "twoweeks", "week"]), insured: z.boolean() });
export type Say = z.infer<typeof Say>;
export const Apply = z.object({ phone: text(40), address: text(300, "Add the address where the hospital can write to you"), signed: text(120, "Type your name to sign") });
export type Apply = z.infer<typeof Apply>;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a day");
export const Move = z.discriminatedUnion("do", [
  z.object({ do: z.literal("phone") }).extend(Say.shape), z.object({ do: z.literal("apply") }).extend(Apply.shape),
  z.object({ do: z.literal("decline") }), z.object({ do: z.literal("silent") }), z.object({ do: z.literal("passed") }), z.object({ do: z.literal("again") }),
  z.object({ do: z.literal("sent"), on: day, how: z.enum(["email", "fax", "mail", "portal", "hand"]) }),
  z.object({ do: z.literal("decided"), on: day, what: z.enum(["free", "part", "no", "withdrawn"]), owedCents: z.number().int().min(0).nullable().default(null) }),
  z.object({ do: z.literal("undo") }),
  z.object({ do: z.literal("fix"), patient: text(120, "Give the patient's name"), born: day, balanceCents: z.number().int().min(1, "Give the balance"), firstBill: day.nullable(), insured: z.boolean().nullable(), note: text(1000) }),
]);
export type Move = z.infer<typeof Move>;
export const Import = z.object({ name: text(200, "Name the file"), text: z.string().max(4_000_000, "That file is too big. Split it in two."), map: z.partialRecord(z.enum(["ref", "patient", "born", "balance", "firstBill", "hospital", "insured"]), z.number().int().min(0).max(200)), hospitalId: z.string().max(64).optional() });

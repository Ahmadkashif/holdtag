import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { addDays } from "../engine/check.ts";
import { record } from "../server/audit.ts";
import type { Scoped } from "../server/scoped.ts";
import { addBatch, linked, move, setAgency } from "./accounts.ts";
import { addHospital, approvePolicy, type Desk, getHospital, readingOf, setForm, setPolicy } from "./hospitals.ts";
import { type Move, NewAgency, NewHospital, type PlacementRow } from "./types.ts";
import { today } from "../server/zone.ts";
import { csv } from "./words.ts";

/** A made-up policy in the layout that real ones use, so the reader has something to read. */
export async function samplePolicy(hospital: string, table: string[][], more: string[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica), b = await pdf.embedFont(StandardFonts.HelveticaBold), c = rgb(0.1, 0.12, 0.2);
  const page = pdf.addPage([612, 792]); let y = 726; pdf.setTitle(`${hospital}: financial assistance policy (sample)`);
  const say = (t: string, size = 10.5, font = f) => { let row = ""; for (const w of t.split(" ")) { if (font.widthOfTextAtSize(`${row} ${w}`, size) > 496) { page.drawText(row, { x: 56, y, size, font, color: c }); y -= size * 1.45; row = w; } else row = row ? `${row} ${w}` : w; } page.drawText(row, { x: 56, y, size, font, color: c }); y -= size * 1.45 + 6; };
  say("SAMPLE. This hospital does not exist.", 9, b); say(hospital, 18, b); say("Financial assistance policy", 13, b); say("This policy explains who can get free or reduced care, and how to apply."); y -= 6;
  say("Discounts by family income", 12, b);
  for (const [i, r] of table.entries()) { r.forEach((t, x) => page.drawText(t, { x: 56 + x * 190, y, size: 10.5, font: i ? f : b, color: c })); y -= 19; }
  y -= 8; for (const m of more) say(m);
  return pdf.save();
}
export async function sampleForm(hospital: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica), b = await pdf.embedFont(StandardFonts.HelveticaBold), page = pdf.addPage([612, 792]), form = pdf.getForm();
  page.drawText(`SAMPLE. ${hospital}`, { x: 56, y: 730, size: 10, font: b }); page.drawText("Application for financial assistance", { x: 56, y: 704, size: 18, font: b });
  ["Patient Name", "Date of Birth", "Account Number", "Phone", "Street Address", "Household Size", "Monthly Gross Income", "Insurance"].forEach((n, i) => { const y = 650 - i * 46; page.drawText(n, { x: 56, y: y + 6, size: 11, font: f }); form.createTextField(n.replace(/ /g, "")).addToPage(page, { x: 210, y: y - 2, width: 330, height: 24 }); });
  page.drawText("Signature ____________________________    Date ______________", { x: 56, y: 240, size: 11, font: f });
  return pdf.save();
}

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every name, hospital and address is made up. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const ws: Desk = { id, userId: null, userName: "Sample Owner", data, record: (...a) => record({ workspaceId: id, userId: null, userName: "Sample Owner" }, ...a) };
  const now = today(ws), ago = (n: number) => addDays(now, -n);
  setAgency(ws, NewAgency.parse({ sender: "Sample Help Desk", fullName: "Sample Patient Accounts, a made-up agency", phone: "(555) 555-0142", email: "help@example.com", address: "PO Box 1, Sampleton", wording: "SAMPLE WORDING. Your agency puts its own notice here, as written by its own lawyer: who you are, what this message is for, and how to stop messages like it." }));
  const add = (name: string, state: string, x: object = {}) => addHospital(ws, NewHospital.parse({ name, state, phone: "(555) 555-0110", email: "assistance@example.com", address: "1 Example Way, Sampleton", papers: "Last two pay stubs or a letter about benefits. Last tax return, if there is one.", ...x })).id;
  const file = (name: string, bytes: Uint8Array) => ({ name, bytes });
  const read = async (h: string, table: string[][], more: string[], ok = true) => { const name = getHospital(ws, h).name; const row = await setPolicy(ws, h, file("Sample policy.pdf", await samplePolicy(name, table, more))), r = readingOf(row)!; if (ok) approvePolicy(ws, h, r.bands.map(({ upTo, off, who }) => ({ upTo, off, who })), row.window_days); };
  const apply240 = "You may apply for up to 240 days after the date of the first billing statement.";
  const general = add("Example General Hospital", "PA"), valley = add("Sample Valley Medical Center", "OH", { phone: "(555) 555-0118" }), shore = add("Placeholder Shore Hospital", "HI", { phone: "(555) 555-0127" });
  await read(general, [["Federal poverty level", "Discount"], ["At or below 200%", "100%"], ["201% - 250%", "75%"], ["251% - 300%", "50%"]], [apply240, "Patients with large medical bills can ask for a review at any income."]);
  await setForm(ws, general, file("Sample application.pdf", await sampleForm("Example General Hospital")));
  await read(valley, [["Federal poverty level", "Discount", "Patients"], ["Up to 250%", "100%", "Uninsured and insured"], ["251% - 400%", "60%", "Uninsured"]], ["Applications are accepted for one year (365 days) after the first billing statement."]);
  await read(shore, [["Federal poverty level", "Discount"], ["Up to 300%", "100%"], ["301% - 350%", "40%"]], [apply240], false);

  const people = "Jordan Sample,Riley Example,Casey Placeholder,Morgan Specimen,Avery Testcase,Quinn Sample,Rowan Example,Skyler Placeholder,Emerson Specimen,Finley Testcase,Harper Sample,Kendall Example,Logan Placeholder,Marlowe Specimen,Noel Testcase,Oakley Sample,Parker Example,Reese Placeholder,Sage Specimen,Tatum Testcase,Blair Sample,Devon Example,Ellis Placeholder,Frankie Specimen".split(",");
  const load = (name: string, from: number, to: number, bill: (i: number) => string | null) => addBatch(ws, name, csv([["Account", "Patient", "Date of birth", "Balance", "First bill", "Hospital", "Insured"], ...people.slice(from, to).map((p, k) => { const i = from + k; return [`${i % 2 ? "SV" : "EG"}-${10418 + i * 37}`, p, `${1951 + ((i * 7) % 50)}-0${(i % 9) + 1}-1${i % 9}`, 340 + ((i * 1873) % 6200) + (i % 4) * 0.25, bill(i), i >= 21 ? "Placeholder Shore Hospital" : i % 2 ? "Sample Valley Medical Center" : "Example General Hospital", i % 3 === 0 ? "yes" : i % 3 === 1 ? "no" : ""]; })]), {});
  load("Sample placement, last month.csv", 0, 12, (i) => ago(i === 10 ? 262 : 96 + i * 9)); load("Sample placement, this week.csv", 12, 24, (i) => (i === 20 ? null : ago(i === 18 ? 251 : 41 + (i - 12) * 13)));
  const all = data.list<PlacementRow>("placement", { order: "ref" }), of = (n: number) => all.find((p) => p.patient === people[n])!, go = (n: number, ...ms: Move[]) => { for (const m of ms) move(ws, of(n).id, m); };
  const phone = (people: number, paid: number, pay: "year" | "month" | "twoweeks" | "week", insured: boolean): Move => ({ do: "phone", people, paid, pay, insured }), sign: Move = { do: "apply", phone: "(555) 555-0163", address: "88 Example Road, Sampleton", signed: "By phone" };
  const late = (n: number, change: Partial<PlacementRow>) => data.update("placement", of(n).id, change);
  // Finished, so there is something to open and download.
  go(0, phone(4, 3400, "month", true), sign, { do: "sent", on: now, how: "email" }, { do: "decided", on: now, what: "free", owedCents: null }); late(0, { asked_on: ago(27), held_on: ago(27), sent_on: ago(26), decided_on: ago(9) });
  go(1, phone(2, 1450, "twoweeks", false), sign, { do: "sent", on: now, how: "fax" }, { do: "decided", on: now, what: "part", owedCents: Math.round(of(1).balance_cents * 0.4) }); late(1, { asked_on: ago(26), held_on: ago(26), sent_on: ago(25), decided_on: ago(6) });
  go(2, phone(1, 61_000, "year", true), { do: "decline" }); late(2, { asked_on: ago(25) });
  go(3, phone(5, 890, "week", false), sign, { do: "sent", on: now, how: "portal" }); late(3, { asked_on: ago(20), held_on: ago(20), sent_on: ago(18) });
  go(4, phone(3, 2900, "month", false), sign, { do: "sent", on: now, how: "mail" }); late(4, { asked_on: ago(16), held_on: ago(16), sent_on: ago(15) });
  go(5, phone(3, 47_000, "year", true), sign); late(5, { asked_on: ago(4), held_on: ago(2) });
  go(6, phone(6, 4100, "month", false), sign); late(6, { asked_on: ago(3), held_on: ago(1) });
  for (const n of [7, 8, 9, 11]) { linked(ws, of(n).id); go(n, { do: "asked", on: now }); } late(7, { asked_on: ago(33) }); late(8, { asked_on: ago(12) }); late(9, { asked_on: ago(12) });
  late(11, { asked_on: ago(24) }); go(11, { do: "silent" });
}

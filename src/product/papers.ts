// The papers: an application for the hospital, and the report that shows every account was checked.
import { PDFDocument, type PDFFont, rgb, StandardFonts } from "pdf-lib";
import { federal } from "../engine/check.ts";
import { line, poverty } from "../engine/data/poverty.ts";
import { answersOf, earlierOf, missingOf } from "./accounts.ts";
import { plain, type Slot } from "./fill.ts";
import { type AgencyRow, type Answers, type Box, BOX, type HospitalRow, type LeftRow, PAY, type PlacementRow, SAID, SENT, type Sorted } from "./types.ts";
import { dayOf, today } from "../server/zone.ts";
import { dollars, many, money, niceDate, offWords } from "./words.ts";

const ink = rgb(0.07, 0.13, 0.3), soft = rgb(0.32, 0.37, 0.5), rule = rgb(0.76, 0.8, 0.88), W = 612, H = 792, M = 54;
async function paper(title: string, foot: string) {
  const pdf = await PDFDocument.create(), normal = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.setTitle(title); pdf.setCreator("Holdtag"); pdf.setProducer("Holdtag"); pdf.setLanguage("en-US");
  let page = pdf.addPage([W, H]), y = H - M;
  const room = (h: number) => { if (y - h < M + 14) { page = pdf.addPage([W, H]); y = H - M; return true; } return false; };
  const wrap = (t: string, font: PDFFont, size: number, width: number) => {
    const out: string[] = []; let row = "";
    for (let word of plain(font, t).split(" ")) {
      while (font.widthOfTextAtSize(word, size) > width) { let n = word.length; while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--; if (row) out.push(row); out.push(word.slice(0, n)); word = word.slice(n); row = ""; }
      const next = row ? `${row} ${word}` : word; if (font.widthOfTextAtSize(next, size) > width) { out.push(row); row = word; } else row = next;
    }
    if (row) out.push(row); return out;
  };
  const text = (t: string, { size = 10.5, font = normal, c = ink, gap = 5 } = {}) => { for (const l of wrap(t, font, size, W - 2 * M)) { room(size * 1.4); y -= size * 1.35; page.drawText(l, { x: M, y, size, font, color: c }); } y -= gap; };
  const line = () => { y -= 3; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: rule }); y -= 8; };
  const pair = (a: string, b: string) => { const rows = wrap(b, bold, 10.5, W - 2 * M - 170); room(rows.length * 14.5 + 3); page.drawText(plain(normal, a), { x: M, y: y - 11, size: 10.5, font: normal, color: soft }); for (const r of rows) { y -= 14.2; page.drawText(r, { x: M + 170, y: y + 3.2, size: 10.5, font: bold, color: ink }); } y -= 3; };
  const cells = (row: string[], widths: number[], head = false) => { const f = head ? bold : normal, ls = row.map((c, i) => wrap(c, f, 8.4, widths[i]! - 6)), h = Math.max(...ls.map((l) => l.length)) * 10.6 + 6; const fresh = room(h); let x = M; ls.forEach((l, i) => { l.forEach((t, n) => page.drawText(t, { x, y: y - 9 - n * 10.6, size: 8.4, font: f, color: head ? soft : ink })); x += widths[i]!; }); y -= h; page.drawLine({ start: { x: M, y: y + 1 }, end: { x: W - M, y: y + 1 }, thickness: 0.4, color: rule }); return fresh; };
  const done = async () => { const ps = pdf.getPages(); ps.forEach((p, n) => p.drawText(plain(normal, `${foot}. Page ${n + 1} of ${ps.length}`), { x: M, y: 30, size: 8, font: normal, color: soft })); return new Uint8Array(await pdf.save()) as Uint8Array<ArrayBuffer>; };
  return { text, line, pair, cells, done, bold, soft };
}

/** What the policy lists for these answers. It never says that someone won't get help. */
export function policyWords(a: Answers): string {
  const { band, listedTo } = a.check, people = many(a.family.people, "person", "people");
  if (band) return `The hospital's policy lists ${offWords(band.off)} for ${people} with an income up to ${dollars(Math.floor((line(a.family.people, a.place) * band.upTo) / 100))} a year.`;
  return listedTo === null ? "The hospital's policy has no income line for this kind of cover. The hospital can say what else it offers." : `The highest income line in the hospital's policy for ${people} is ${dollars(listedTo)} a year. The hospital can still look at the whole situation, such as large medical bills or lost work.`;
}

export async function applicationPdf(p: PlacementRow, h: HospitalRow, agency: AgencyRow | null, on: string): Promise<Uint8Array<ArrayBuffer>> {
  const a = answersOf(p)!, d = await paper(`Application for financial assistance, ${p.ref}`, `Account ${p.ref}`);
  d.text("Application for financial assistance", { size: 20, font: d.bold, gap: 6 }); d.text(`To ${h.name}${h.address ? `, ${h.address}` : ""}`, { font: d.bold }); d.line();
  for (const [k, v] of [["Patient", p.patient], ["Date of birth", niceDate(p.born)], ["Account number", p.ref], ["Balance", money(p.balance_cents)], ["First bill", p.first_bill ? niceDate(p.first_bill) : "Not known"], ["Phone", a.contact?.phone || "Not given"], ["Address", a.contact?.address || "Not given"]] as const) d.pair(k, v);
  d.line(); d.text("What the patient says", { size: 13, font: d.bold });
  for (const [k, v] of [["People in the household", String(a.family.people)], ["Income before tax", `${money(Math.round(a.paid * 100))} ${PAY[a.pay][0]}${a.pay === "year" ? "" : `, ${dollars(a.family.income)} a year`}`], ["Has insurance", a.family.insured ? "Yes" : "No"]] as const) d.pair(k, v);
  d.text(a.by === "patient" ? "The patient gave these answers online." : `The patient gave these answers by phone to ${a.by}.`, { size: 9.5, c: d.soft });
  d.line(); d.text("Beside your policy", { size: 13, font: d.bold }); d.text(policyWords(a)); d.text(`The income is ${a.check.share}% of the ${poverty.year} federal poverty guideline for this household. The decision is the hospital's.`, { size: 9.5, c: d.soft });
  d.line(); d.text("Signature", { size: 13, font: d.bold });
  if (a.by === "patient" && a.contact?.signed) d.text(`I ask ${h.name} to consider me for financial assistance. What I said here is true as far as I know. Signed by typing: ${a.contact.signed}, ${niceDate(p.held_on ?? on)}.`);
  else d.text("Given by phone, so not signed yet. Patient's signature: ______________________________  Date: ______________");
  if (h.papers) { d.text("Papers the hospital asks for", { size: 13, font: d.bold }); d.text(h.papers); }
  if (agency) d.text(`Sent on the patient's behalf by ${agency.full_name}, ${[agency.phone, agency.email].filter(Boolean).join(", ")}. Collection on this account is on hold from ${niceDate(p.held_on ?? on)} until you decide. Please send your decision to the patient and to us.`, { size: 9.5, c: d.soft });
  return d.done();
}

/** The hospital's own form with the answers typed in. The boxes stay open, so anything can still be changed or added. */
export async function filledForm(form: { bytes: Uint8Array; map: Record<string, string> }, p: PlacementRow, on: string): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.load(form.bytes), a = answersOf(p)!, font = await pdf.embedFont(StandardFonts.Helvetica), f = pdf.getForm();
  const value: Record<Slot, string> = { name: p.patient, born: niceDate(p.born), phone: a.contact?.phone ?? "", address: a.contact?.address ?? "", ref: p.ref, balance: money(p.balance_cents), people: String(a.family.people), year: dollars(a.family.income), month: dollars(a.family.income / 12), insured: a.family.insured ? "Yes" : "No", today: niceDate(on) };
  for (const [name, slot] of Object.entries(form.map)) { const v = value[slot as Slot]; if (!v) continue; try { const box = f.getTextField(name), max = box.getMaxLength(); box.setText(plain(font, max ? v.slice(0, max) : v)); } catch { /* the form changed */ } }
  f.updateFieldAppearances(font);
  return new Uint8Array(await pdf.save());
}

/** What to ask when the answers are above every line, or no line covers them. */
export const askWords = (a: Answers) => (a.check.band ? null : `${a.check.listedTo === null ? "" : "These answers are above the lines it lists. "}The patient can apply anyway, or ask the hospital what it has for large medical bills, lost work and paying over time.`);
export type Tally = Record<Box, number>;
export const tally = (rows: { box: Box }[]) => { const t = Object.fromEntries(Object.keys(BOX).map((b) => [b, 0])) as Tally; for (const r of rows) t[r.box]++; return t; };
/** What can be said of an account. Someone who answered is never "no answer". */
export const said = (p: PlacementRow) => (p.answers && p.state === "asked" ? "Answered, not applied yet" : p.answers && p.state === "silent" ? "Answered, didn't apply" : SAID[p.state]);
/** The one line above the desk. It says that all is done only when no pile waits for anyone. */
export function headline(t: Tally): string {
  const say: [Box, string, string][] = [["ask", "patient to ask first", "patients to ask first"], ["linked", "link to send", "links to send"], ["send", "application to send", "applications to send"], ["told", "patient answered and hasn't applied", "patients answered and haven't applied"], ["fix", "account with something missing", "accounts with something missing"], ["wrong", "link reached the wrong person", "links reached the wrong person"], ["late", "account past the time to apply", "accounts past the time to apply"], ["asked", "patient hasn't answered yet", "patients haven't answered yet"], ["waiting", "application with the hospital", "applications with the hospital"]];
  const next = say.find(([b]) => t[b] > 0); return next ? many(t[next[0]], next[1], next[2]) : "Every account is closed";
}
const how = (s: string | null) => (s ? ` ${SENT[s as keyof typeof SENT].toLowerCase()}` : ""), owes = (state: string, cents: number | null) => (state === "part" ? `, ${money(cents!)} still owed` : "");
const needed = (m: { on: string; until: string }) => `Hospital asked for papers ${niceDate(m.on)}, by ${niceDate(m.until)}`;
/** What happened to an account, for the desk and the hospital's report. Incomes and papers are never named. */
export function outcome(p: PlacementRow): string {
  const asked = p.asked_on && p.state !== "wrong" ? [`Asked ${niceDate(p.asked_on)} by ${p.asked_how}`] : [], earlier = earlierOf(p), need = missingOf(p);
  if (!earlier.length && !need) return `${[said(p), ...asked, ...(p.sent_on ? [`Sent ${niceDate(p.sent_on)}${how(p.sent_how)}`] : []), ...(p.decided_on ? [`Decided ${niceDate(p.decided_on)}`] : [])].join(". ")}${owes(p.state, p.owed_cents)}`;
  // More than one round: told in the order it happened.
  const out = [...asked]; let verb = "Sent";
  for (const e of earlier) { out.push(`${verb} ${niceDate(e.sentOn)}${how(e.sentHow)}`); if (e.missing) out.push(needed(e.missing)); if (e.what === "missing") verb = "Sent again"; else { out.push(`${SAID[e.what]} ${niceDate(e.on)}${owes(e.what, e.owed)}`); verb = "Asked to look again"; } }
  out.push(`${verb} ${niceDate(p.sent_on!)}${how(p.sent_how)}`); if (need) out.push(needed(need));
  out.push(`${SAID[p.state]}${p.decided_on ? ` ${niceDate(p.decided_on)}` : ""}${owes(p.state, p.owed_cents)}`); return out.join(". ");
}
/** Everyone who must not be chased for money today, and why. */
export const holdWhy = (r: Sorted): string | null => (r.state === "sent" ? "With the hospital" : r.state === "missing" ? "Papers missing" : r.state === "answered" ? "Papers to send" : ({ ask: r.better ? "Policy lists more now, ask again" : "Not asked yet", linked: "Link made, not sent", asked: "Asked, no answer yet", told: "Answered, not applied", fix: "Something is missing", wrong: "Reached the wrong person", free: "Nothing owed" } as Partial<Record<Box, string>>)[r.box] ?? null);

export async function reportPdf(h: HospitalRow, rows: Sorted[], agency: AgencyRow | null, ws: { id: string; name: string }, left: (LeftRow & { file: string })[] = []): Promise<Uint8Array<ArrayBuffer>> {
  const on = today(ws), d = await paper(`Financial assistance check, ${h.name}`, `${h.name}, ${niceDate(on)}`), t = tally(rows), n = (f: (r: Sorted) => boolean) => rows.filter(f).length, asked = (r: Sorted) => !!r.asked_on && r.state !== "wrong";
  d.text("Was every account checked for financial assistance?", { size: 19, font: d.bold, gap: 6 }); d.text(`${h.name}. Report by ${agency?.full_name ?? ws.name}, ${niceDate(on)}.`, { c: d.soft }); d.line();
  const no = n((r) => r.state === "no" || earlierOf(r).some((e) => e.what === "no")), again = n((r) => earlierOf(r).some((e) => e.what !== "missing")), lapsed = n((r) => r.state === "lapsed");
  for (const [k, v, show] of [["Accounts", rows.length, 1], ["Lines left out of your files", left.length, left.length], ["Patients asked", n(asked), 1], ["Not asked yet", n((r) => !asked(r) && ["ask", "linked", "fix", "wrong"].includes(r.box)), 1], ["Past the time to apply, not asked", n((r) => !asked(r) && ["late", "unasked"].includes(r.box)), 1], ["On hold now", t.send + t.waiting, 1], ["Whole bill taken off", t.free, 1], ["Part of the bill taken off", n((r) => r.state === "part"), 1], ["Not approved at least once", no, no], ["Not completed in time", lapsed, lapsed], ["Asked to look again", again, again]] as const) if (show) d.pair(k, String(v));
  d.line(); d.text(h.approved_at ? `Policy used: approved by ${h.approved_by} on ${niceDate(dayOf(ws, h.approved_at))}. Applications are taken for ${h.window_days} days from the first bill, or until the deadline in the hospital's written notice if that is later.` : "No policy has been approved for this hospital yet.", { size: 9.5, c: d.soft });
  if (h.nonprofit) d.text(`The federal rule for non-profit hospitals, ${federal.cite}, bars credit reporting, lawsuits, liens and wage garnishing for at least the first ${federal.hold} days from the first bill, until 30 days after the hospital's written notice, and while an application is being decided. ${federal.link}`, { size: 9.5, c: d.soft });
  const w = [92, 62, 66, 78, 206], head = () => d.cells(["Account", "Balance", "First bill", "Apply by", "What happened"], w, true);
  head(); for (const r of rows) d.cells([r.ref, money(r.balance_cents), r.first_bill ?? "Not known", r.applyBy ?? "Not known", outcome(r)], w);
  if (left.length) { d.text(""); d.text("Lines left out of your files", { size: 13, font: d.bold }); d.text("These lines are not among the accounts above. Nobody was asked about them.", { size: 9.5, c: d.soft }); const x = [92, 176, 236]; d.cells(["Account", "File and line", "Why"], x, true); for (const l of left) d.cells([l.ref || "No number", `${l.file}, line ${l.line}`, l.what], x); }
  d.text(""); d.text("Patients' names and incomes are not in this report, on purpose.", { size: 9, c: d.soft });
  return d.done();
}

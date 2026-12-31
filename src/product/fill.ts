// The hospital's own application form: which box takes which answer, and the filled copy.
import { PDFDocument, PDFTextField, type PDFFont } from "pdf-lib";
import type { Slot } from "./answers.ts";
import { Oops } from "../server/errors.ts";

export { ANSWERS, type Slot } from "./answers.ts";
const HINT: [Slot, RegExp][] = [
  ["born", /birth|dob/i], ["ref", /account|acct|\bmrn\b/i], ["people", /household.*(?:size|number|members)|family.*size|number.*(?:household|family|depend)|people/i], ["month", /month/i], ["year", /annual|year|gross.*income/i],
  ["insured", /insur/i], ["balance", /balance|amount.*(?:due|owed)/i], ["phone", /phone|tel\b|cell/i], ["address", /address|street/i], ["name", /patient.*name|^name|full.?name|applicant/i], ["today", /^date$|today|date.*sign/i],
];

/** The boxes in a form that can be typed into, with our guess for each. Each answer is used once. */
export async function formFields(bytes: Uint8Array): Promise<{ fields: string[]; map: Record<string, string> }> {
  let pdf: PDFDocument;
  try { pdf = await PDFDocument.load(bytes); } catch { throw new Oops(422, "We can't open that form. It may have a password."); }
  const fields = pdf.getForm().getFields().filter((f): f is PDFTextField => f instanceof PDFTextField && !f.isReadOnly()).map((f) => f.getName()).slice(0, 300);
  const map: Record<string, string> = {}, used = new Set<Slot>();
  for (const f of fields) { const words = f.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_.[\]\d]+/g, " ").trim(), hit = HINT.find(([s, r]) => !used.has(s) && r.test(words)); if (hit) { map[f] = hit[0]; used.add(hit[0]); } }
  return { fields, map };
}

/** The PDF's built-in letters cover Western Europe. Accents outside that are dropped, and other scripts show as "?". */
export function plain(font: PDFFont, text: string): string {
  return [...text.normalize("NFC").replace(/\s+/g, " ")].map((c) => { for (const t of [c, c.normalize("NFD").replace(/\p{M}/gu, "")]) { try { font.encodeText(t); if (t) return t; } catch { /* next */ } } return "?"; }).join("");
}

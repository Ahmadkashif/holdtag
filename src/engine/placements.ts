/** Reads the file of accounts that a hospital sends to an agency. */
export type Column = "ref" | "patient" | "born" | "balance" | "firstBill" | "hospital" | "insured" | "notice";
export type Row = { ref: string; patient: string; born: string; balanceCents: number; firstBill: string | null; hospital: string; insured: boolean | null; /** The deadline in the hospital's written notice. */ notice: string | null };
/** A line that was left out. It keeps its number and hospital, so the report can name it. */
export type Trouble = { line: number; what: string; ref: string; hospital: string; twice: boolean };

export const COLUMNS: Record<Column, { label: string; need: boolean; hint: RegExp }> = {
  ref: { label: "Account number", need: true, hint: /account|acct|ref|file ?(?:no|num)|^id$/i },
  patient: { label: "Patient's name", need: true, hint: /patient|debtor|guarantor|^name$|full ?name/i },
  born: { label: "Date of birth", need: true, hint: /birth|dob|born/i },
  balance: { label: "Balance", need: true, hint: /balance|amount|due|owed/i },
  firstBill: { label: "Date of the first bill", need: false, hint: /first.*(?:bill|statement)|statement.*date|bill.*date/i },
  hospital: { label: "Hospital", need: false, hint: /hospital|facility|client|provider/i },
  insured: { label: "Has insurance", need: false, hint: /insur|cover|payer/i },
  notice: { label: "Deadline in the hospital's written notice", need: false, hint: /notice|deadline/i },
};

/** Comma, tab or semicolon separated, with quotes. */
export function table(text: string): string[][] {
  const t = text.replace(/^\ufeff/, ""), head = t.split("\n", 1)[0]!, sep = [",", "\t", ";", "|"].map((s) => [s, head.split(s).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (quoted) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === sep) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows.filter((r) => r.some(Boolean));
}

/** Our guess at which column is which. The person can change it. */
export function guess(head: string[]): Partial<Record<Column, number>> {
  const out: Partial<Record<Column, number>> = {}, taken = new Set<number>();
  for (const c of ["born", "notice", "firstBill", "insured", "hospital", "balance", "patient", "ref"] as const) {
    const i = head.findIndex((h, k) => !taken.has(k) && COLUMNS[c].hint.test(h));
    if (i >= 0) { out[c] = i; taken.add(i); }
  }
  return out;
}

/** 2026-03-09, 3/9/2026 and 03-09-26 are the same day. Months come first, as in the United States. */
export function day(s: string): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s), us = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})$/.exec(s);
  const [y, m, d] = iso ? [+iso[1]!, +iso[2]!, +iso[3]!] : us ? [+us[3]! < 100 ? +us[3]! + (+us[3]! > 30 ? 1900 : 2000) : +us[3]!, +us[1]!, +us[2]!] : [0, 0, 0];
  if (y < 1900 || y > 2100) return null;
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCMonth() === m - 1 && at.getUTCDate() === d ? at.toISOString().slice(0, 10) : null;
}
const OLDEST = 110;
/** A birthday. With two digits for the year, it must fit only one century: "26" can be a baby or someone of 100. */
export function birthday(s: string, today: string): { born: string } | { why: string } {
  const short = /^(\d{1,2}[/\-.]\d{1,2}[/\-.])(\d{2})$/.exec(s), lost = { why: "The date of birth is missing or can't be read" };
  if (!short) { const born = day(s); return born && born < today ? { born } : lost; }
  const [old, young] = [`19${short[2]}`, `20${short[2]}`].map((y) => day(`${short[1]}${y}`)), oldest = `${+today.slice(0, 4) - OLDEST}${today.slice(4)}`;
  const fits = [old, young].filter((d): d is string => !!d && d < today && d >= oldest);
  return fits.length === 2 ? { why: `The birth year "${short[2]}" can be 19${short[2]} or 20${short[2]}. Write all four digits` } : fits[0] ? { born: fits[0] } : lost;
}
export function cents(s: string): number | null {
  const n = s.replace(/[$,\s]/g, "");
  return /^\d+(?:\.\d{1,2})?$/.test(n) ? Math.round(+n * 100) : null;
}

export function readRows(rows: string[][], map: Partial<Record<Column, number>>, today: string): { good: Row[]; bad: Trouble[] } {
  const good: Row[] = [], bad: Trouble[] = [], seen = new Set<string>(), at = (r: string[], c: Column) => (map[c] === undefined ? "" : (r[map[c]!] ?? ""));
  rows.slice(1).forEach((r, i) => {
    const line = i + 2, ref = at(r, "ref").slice(0, 60), hospital = at(r, "hospital").slice(0, 160), no = (what: string, twice = false) => { bad.push({ line, what, ref, hospital, twice }); };
    const patient = at(r, "patient").slice(0, 120), birth = birthday(at(r, "born"), today), balance = cents(at(r, "balance")), billText = at(r, "firstBill"), bill = billText ? day(billText) : null, ins = at(r, "insured"), noticeText = at(r, "notice"), notice = noticeText ? day(noticeText) : null;
    // Two hospitals can use the same number.
    const key = JSON.stringify([hospital.toLowerCase(), ref]);
    if (!ref) return no("No account number"); if (map.hospital !== undefined && !hospital) return no(`Account ${ref} has no hospital`); if (seen.has(key)) return no(`Account ${ref} is in the file twice`, true);
    if (!patient) return no("No patient name"); if ("why" in birth) return no(birth.why);
    if (!balance) return no("The balance is missing, zero or can't be read"); if (billText && !bill) return no(`Can't read the first bill date "${billText.slice(0, 20)}"`);
    if (bill && bill > today) return no("The first bill is dated in the future");
    if (noticeText && !notice) return no(`Can't read the notice's deadline "${noticeText.slice(0, 20)}"`);
    seen.add(key);
    good.push({ ref, patient, born: birth.born, balanceCents: balance, firstBill: bill, hospital, notice, insured: /^(?:y|yes|true|1|insured)$/i.test(ins) ? true : /^(?:n|no|false|0|none|uninsured|self.?pay)$/i.test(ins) ? false : null });
  });
  return { good, bad };
}

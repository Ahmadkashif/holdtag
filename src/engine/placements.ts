/** Reads the file of accounts that a hospital sends to an agency. */
export type Column = "ref" | "patient" | "born" | "balance" | "firstBill" | "hospital" | "insured";
export type Row = { ref: string; patient: string; born: string; balanceCents: number; firstBill: string | null; hospital: string; insured: boolean | null };
export type Trouble = { line: number; what: string };

export const COLUMNS: Record<Column, { label: string; need: boolean; hint: RegExp }> = {
  ref: { label: "Account number", need: true, hint: /account|acct|ref|file ?(?:no|num)|^id$/i },
  patient: { label: "Patient's name", need: true, hint: /patient|debtor|guarantor|^name$|full ?name/i },
  born: { label: "Date of birth", need: true, hint: /birth|dob|born/i },
  balance: { label: "Balance", need: true, hint: /balance|amount|due|owed/i },
  firstBill: { label: "Date of the first bill", need: false, hint: /first.*(?:bill|statement)|statement.*date|bill.*date/i },
  hospital: { label: "Hospital", need: false, hint: /hospital|facility|client|provider/i },
  insured: { label: "Has insurance", need: false, hint: /insur|cover|payer/i },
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
  for (const c of ["born", "firstBill", "insured", "hospital", "balance", "patient", "ref"] as const) {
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
export function cents(s: string): number | null {
  const n = s.replace(/[$,\s]/g, "");
  return /^\d+(?:\.\d{1,2})?$/.test(n) ? Math.round(+n * 100) : null;
}

export function readRows(rows: string[][], map: Partial<Record<Column, number>>, today: string): { good: Row[]; bad: Trouble[] } {
  const good: Row[] = [], bad: Trouble[] = [], seen = new Set<string>(), at = (r: string[], c: Column) => (map[c] === undefined ? "" : (r[map[c]!] ?? ""));
  rows.slice(1).forEach((r, i) => {
    const line = i + 2, no = (what: string) => { bad.push({ line, what }); };
    const ref = at(r, "ref").slice(0, 60), patient = at(r, "patient").slice(0, 120), born = day(at(r, "born")), balance = cents(at(r, "balance")), billText = at(r, "firstBill"), bill = billText ? day(billText) : null, ins = at(r, "insured");
    if (!ref) return no("No account number"); if (seen.has(ref)) return no(`Account ${ref} is in the file twice`);
    if (!patient) return no("No patient name"); if (!born || born >= today) return no("The date of birth is missing or can't be read");
    if (!balance) return no("The balance is missing, zero or can't be read"); if (billText && !bill) return no(`Can't read the first bill date "${billText.slice(0, 20)}"`);
    if (bill && bill > today) return no("The first bill is dated in the future");
    seen.add(ref);
    good.push({ ref, patient, born, balanceCents: balance, firstBill: bill, hospital: at(r, "hospital").slice(0, 160), insured: /^(?:y|yes|true|1|insured)$/i.test(ins) ? true : /^(?:n|no|false|0|none|uninsured|self.?pay)$/i.test(ins) ? false : null });
  });
  return { good, bad };
}

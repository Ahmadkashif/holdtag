import type { Found, Who } from "./types.ts";

/** What we could find in a hospital's policy. It is a suggestion: a person checks each line against the page. */
export type Reading = { bands: Found[]; /** Other sets of bands in the same file, when the policy has more than one program. */ others: Found[][]; /** Income limits the policy names without saying how much is taken off. */ limits: { upTo: number; quote: string; page: number }[]; /** True when two parts of the policy give a different limit for free care. */ clash: boolean; window: { days: number; quote: string; page: number } | null };
type Line = { text: string; page: number };
type Range = { lo: number; hi: number; at: number; end: number };
type Hit = Found & { lo: number; line: number; poor: boolean };

const POOR = /poverty|\bFP(?:L|G|IG|GL)s?\b/i;
const MONEY_OFF = /discount|assist|write|written|reduc|charity|adjust|free|forgiv|cover|waive|off\b|relief|award|allowance/i;
const clean = (s: string) => s.replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\u2264/g, "<=").replace(/\u2265/g, ">=").replace(/\s*(?:percent|per cent)\b/gi, "%").replace(/(\d)\s+%/g, "$1%").replace(/(\d)(?:\.0+)%/g, "$1%")
  .replace(/\b(two|three|four|five|six|2|3|4|5|6) times (?=the (?:current )?(?:federal|fpl|fpg|poverty))/gi, (_, n: string) => `${({ two: 2, three: 3, four: 4, five: 5, six: 6 } as Record<string, number>)[n.toLowerCase()] ?? n}00% of `);

/** Income ranges in a piece of text, such as "201% to 250%" or "at or below 200%". */
function ranges(given: string): Range[] {
  const t = given.replaceAll("   ", ";;;"); // a range never crosses from one column to the next
  const out: Range[] = [], free = (at: number, end: number) => !out.some((r) => at < r.end && end > r.at);
  const add = (m: RegExpMatchArray, lo: number, hi: number) => { if (hi >= 50 && hi <= 1000 && lo < hi && free(m.index!, m.index! + m[0].length)) out.push({ lo, hi, at: m.index!, end: m.index! + m[0].length }); };
  const both = /(?:between|from|above|over|greater than|exceeds?|more than|>=?|at)?\s*(\d{1,3})(?:\.\d+)?%?(?:\s*-\s*|\s+(?:to|and|through|thru)\s+|[^\d.;]{0,60}?\b(?:but|and|to|through|up to)\b[^\d.;]{0,40}?|\s*-?\s*<=?\s*)(\d{2,4})(?:\.\d+)?%/gi;
  for (const m of t.matchAll(both)) if (+m[1]! < +m[2]! && (+m[1]! === 0 || +m[1]! >= 50) && !/discount|assist|write|free|patients? (?:up|with)/i.test(m[0])) add(m, +m[1]!, +m[2]!);
  const below = /(?:up to(?: and including)?|(?:equal to or |at or |is )?(?:less|lower|fewer) than(?: or equal to)?|(?:at or |equal to or |falls? )?(?:below|under|within)|(?:does|do|may|must|shall|can)? ?not (?:to )?(?:exceed(?:ing)?|(?:be )?(?:more|greater) than)|no (?:more|greater) than|<=?|maximum of)\s*(?:or equal to\s*)?(\d{2,4})(?:\.\d+)?%/gi;
  for (const m of t.matchAll(below)) add(m, 0, +m[1]!);
  for (const m of t.matchAll(/(\d{2,4})(?:\.\d+)?%(?:\s+(?:of\s+)?(?:the\s+)?(?:current\s+)?(?:federal\s+)?(?:poverty\s+)?(?:(?:income\s+)?(?:guidelines?|level|limit)|FP[LG])s?(?:\s*\([^)]{1,12}\))?)?,?\s*(?:or|and)\s+(?:less|below|lower|under)/gi)) add(m, 0, +m[1]!);
  return out.sort((a, b) => a.at - b.at);
}

/** How much is taken off, as words or a percentage. */
function offs(t: string, taken: Range[], table: boolean): { off: number; at: number; end: number }[] {
  const out: { off: number; at: number; end: number }[] = [];
  for (const m of t.matchAll(/(?<![\d.])(\d{1,3})(?:\.\d+)?%/g)) {
    const at = m.index!, end = at + m[0].length, n = +m[1]!, after = t.slice(end, end + 70), before = t.slice(Math.max(0, at - 60), at);
    if (n > 100 || n < 5 || taken.some((r) => at < r.end && end > r.at)) continue;
    if (/^\s*(?:of|percent of)?\s*(?:the\s+)?(?:patient['’]?s?\s+|guarantor['’]?s?\s+|hospital['’]?s?\s+)?(?:current\s+)?(?:annual|yearly|family|household|gross (?:annual|family|household|income)|income|medicare|medicaid|federal|poverty|fp[lg]|agb|amounts? generally)/i.test(after)) continue;
    if (/exceed\w*\s*(?:at least\s*)?$|(?:agb|amounts generally billed)[^.;]{0,40}$/i.test(before)) continue;
    if (/(?:pays?|owes?|responsible for|pay)\s*(?:only\s*)?(?:up to\s*)?$/i.test(before)) { out.push({ off: 100 - n, at, end }); continue; }
    if (table || MONEY_OFF.test(after) || MONEY_OFF.test(before)) out.push({ off: n, at, end });
  }
  for (const m of t.matchAll(/\bfree (?:medically necessary |health ?|hospital )*(?:care|of charge)|full (?:charity|write[- ]?off|financial assistance|write-?off|discount|assistance|adjustment)|no (?:charge|cost) (?:to|for)|fully (?:discounted|forgiven|covered)/gi)) if (!out.some((o) => o.off === 100)) out.push({ off: 100, at: m.index!, end: m.index! + m[0].length });
  return out.sort((a, b) => a.at - b.at);
}

function who(t: string): Who {
  const un = /un-?insured|without insurance|self-?pay/i.test(t), ins = /(?<!un)(?<!un-)\binsured|under-?insured|after insurance|co-?pay|deductible/i.test(t);
  return un && !ins ? "uninsured" : ins && !un && !/under-?insured/i.test(t) ? "insured" : "all";
}

/** Pairs each range with its discount: the first one after it and before the next range, or else the one just before it. */
function pairs(t: string, table: boolean): { lo: number; hi: number; off: number }[] {
  const rs = ranges(t); if (!rs.length) return [];
  const os = offs(t, rs, table), out: { lo: number; hi: number; off: number }[] = [], used = new Set<number>();
  for (const [i, r] of rs.entries()) {
    const next = rs[i + 1]?.at ?? Infinity, prev = rs[i - 1]?.end ?? -1;
    let k = os.findIndex((o, j) => !used.has(j) && o.at >= r.end && o.at < next);
    const first = os.findIndex((o, j) => !used.has(j) && o.at > prev && o.end <= r.at);
    if (first >= 0 && (k < 0 || r.at - os[first]!.end < os[k]!.at - r.end) && !table) k = first;
    if (k < 0) k = first;
    if (k >= 0) { used.add(k); out.push({ lo: r.lo, hi: r.hi, off: os[k]!.off }); }
  }
  return out;
}

export function readPolicy(pages: string[][]): Reading {
  const lines: Line[] = pages.flatMap((p, i) => p.map((text) => ({ text: clean(text), page: i + 1 }))), hits: Hit[] = [];
  const near = (i: number, back = 14) => lines.slice(Math.max(0, i - back), i + 3).some((l) => POOR.test(l.text));
  // Rows of a table: the range and the discount are on one line.
  lines.forEach((l, i) => {
    const table = l.text.includes("   ") || l.text.length < 60;
    if (table && near(i)) for (const p of pairs(l.text, true)) hits.push({ upTo: p.hi, lo: p.lo, off: p.off, who: who(l.text), quote: l.text.replace(/ {2,}/g, " | "), page: l.page, line: i, poor: true });
  });
  // Tables that run across: a row of ranges above or below a row of discounts.
  hits.push(...across(lines, near));
  // Sentences, joined over line breaks.
  for (const s of sentences(lines)) if (POOR.test(s.text)) for (const p of pairs(s.text, false)) hits.push({ upTo: p.hi, lo: p.lo, off: p.off, who: who(s.text), quote: s.text.slice(0, 400), page: s.page, line: s.line, poor: true });
  const sets = ladders(hits), best = sets[0], limits: Reading["limits"] = [];
  // A lower discount for one group, written as its own program further on, continues the same set.
  for (const s of best ? sets.slice(1) : []) if (s.length === 1 && s[0]!.who !== "all" && s[0]!.upTo > best!.at(-1)!.upTo && s[0]!.off < best!.at(-1)!.off && Math.abs(s[0]!.line - best!.at(-1)!.line) < 60) { best!.push(s[0]!); sets.splice(sets.indexOf(s), 1); break; }
  for (const s of sentences(lines)) if (POOR.test(s.text) && /eligib|qualif|assist|charity/i.test(s.text)) for (const x of ranges(s.text)) if (!hits.some((h) => h.upTo === x.hi) && !limits.some((l) => l.upTo === x.hi)) limits.push({ upTo: x.hi, quote: s.text.slice(0, 400), page: s.page });
  const freeUpTo = (s: Hit[]) => Math.max(0, ...s.filter((h) => h.off === 100 && h.lo <= 1).map((h) => h.upTo)), main = best ? freeUpTo(best) : 0;
  const clash = main > 0 && sets.slice(1).some((s) => { const f = freeUpTo(s); return f > 100 && Math.abs(f - main) > 1; });
  const strip = (l: Hit[]): Found[] => l.filter((h, i) => l[i + 1]?.off !== h.off || l[i + 1]!.who !== h.who).map(({ upTo, off, who, quote, page }) => ({ upTo, off, who, quote, page }));
  return { bands: strip(sets[0] ?? []), others: sets.slice(1, 4).map(strip), limits: limits.slice(0, 5), clash, window: windowOf(lines) };
}

function sentences(lines: Line[]) {
  const out: { text: string; page: number; line: number }[] = [];
  let now: { text: string; page: number; line: number } | null = null;
  const end = () => { if (now) out.push(now); now = null; };
  lines.forEach((l, i) => {
    const t = l.text.trim();
    if (!t || t.includes("   ") && !/^(?:[\d.a-z]{1,6}[.)]|[•o\-*])\s/i.test(t)) return end();
    if (/^(?:\(?[a-z0-9]{1,3}[.)]|\d+(?:\.\d+)+\.?|[•▪●\-*])\s/i.test(t) && !/\b(?:an?|the|for|to|of|and|or|by|at)$/i.test((now as { text: string } | null)?.text ?? "")) end();
    for (const part of t.split(/(?<=[a-z)%\]][.;:])\s+(?=[A-Z(])/)) {
      if (now) now.text += ` ${part}`; else now = { text: part, page: l.page, line: i };
      if (/[a-z)%\]][.;]$/.test(part)) end();
    }
    if (now && (now as { text: string }).text.length > 900) end();
  });
  end();
  return out;
}

/** Percentages of a row, in order. "0% - 133%" and "134% - 175%" give the upper ends when the row holds ranges. */
function across(lines: Line[], near: (i: number, back?: number) => boolean): Hit[] {
  const out: Hit[] = [], nums = (t: string) => [...t.matchAll(/(?<![\d.])(\d{1,4})(?:\.\d+)?%/g)].map((m) => +m[1]!);
  const join = (a: string, b: string) => `${a.replace(/ {2,}/g, " | ")} / ${b.replace(/ {2,}/g, " | ")}`;
  lines.forEach((l, i) => {
    const plain = l.text.split("   ").map((c) => /^\(?(\d{1,3})(?:\.\d+)?%\)?$/.exec(c.trim())?.[1]), above = ranges(lines[i - 1]?.text ?? "");
    if (plain.length > 1 && plain.every(Boolean) && above.length === plain.length && near(i)) { above.forEach((a, x) => out.push({ upTo: a.hi, lo: a.lo, off: +plain[x]!, who: "all", quote: join(lines[i - 1]!.text, l.text), page: l.page, line: i, poor: true })); return; }
    // A row such as "Uninsured | 100% | 95% | 90%" with the poverty levels in a row just above it.
    const row = nums(l.text), group = who(l.text);
    if (row.length > 2 && row[0] === 100 && row.every((n, x) => !x || n <= row[x - 1]!) && !ranges(l.text).length) for (const up of lines.slice(Math.max(0, i - 3), i).reverse()) {
      const top = nums(up.text); if (!POOR.test(up.text) || top.length !== row.length || top.some((n, x) => x > 0 && n <= top[x - 1]!) || top.at(-1)! <= 100) continue;
      top.forEach((hi, x) => out.push({ upTo: hi, lo: top[x - 1] ?? 0, off: row[x]!, who: group, quote: join(up.text, l.text), page: l.page, line: i, poor: true })); return;
    }
    // Column heads with the discount written under each, such as "200% FPL | 200% to 300% FPL" over "(100% discount) | (50% discount)".
    const under = l.text.split("   ").map((c) => /^\(?(\d{1,3})% (?:discount|assistance|write-?off|reduction|adjustment)\)?$/i.exec(c.trim())?.[1]);
    const heads = lines[i - 1]?.text.split("   ").filter((c) => /%/.test(c)).map((c) => Math.max(...nums(c))) ?? [];
    if (under.length > 1 && under.every(Boolean) && heads.length === under.length && near(i)) { heads.forEach((hi, x) => out.push({ upTo: hi, lo: heads[x - 1] ?? 0, off: +under[x]!, who: "all", quote: join(lines[i - 1]!.text, l.text), page: l.page, line: i, poor: true })); return; }
    if (!/discount|reduction|adjust|write|assistance|allowance/i.test(l.text) || ranges(l.text).length) return;
    const off = nums(l.text); if (off.length < 3 || off.some((n) => n > 100) || !near(i)) return;
    for (let k = 1; k <= 14; k++) for (const j of [i - k, i + k]) {
      const row = lines[j]; if (!row || (row.text.match(/%\s*-(?=\s|$)/g)?.length ?? 0) > 1) continue; // only the lower ends of ranges split over two lines
      const rs = ranges(row.text).map((r) => r.hi), up = rs.length >= 3 ? rs : nums(row.text);
      const rising = up.length >= 3 && up.every((n, x) => !x || n > up[x - 1]!) && up.at(-1)! > 150;
      if (!rising) continue;
      // The poverty level itself is often the first column, so line the two rows up from the right when they differ by one.
      const shift = up.length - off.length; if (shift < -1 || shift > 1) continue;
      up.forEach((hi, x) => { const o = off[shift === -1 ? x + 1 : x]; if (o) out.push({ upTo: hi, lo: up[x - 1] ?? 0, off: o, who: "all", quote: join(row.text, l.text), page: l.page, line: i, poor: true }); });
      return;
    }
  });
  return out;
}

/** Groups hits that sit close together into sets of bands that rise in income and fall in discount, best set first. */
function ladders(hits: Hit[]): Hit[][] {
  const order = [...hits].sort((a, b) => a.line - b.line || a.upTo - b.upTo), sets: Hit[][] = [];
  for (const h of order) {
    const at = sets.findLast((s) => {
      const last = s.at(-1)!;
      return h.line - last.line <= 14 && h.upTo > last.upTo && h.off <= last.off && (h.lo === 0 || Math.abs(h.lo - last.upTo) <= 2);
    });
    if (at) at.push(h); else if (!sets.some((s) => s.some((x) => x.upTo === h.upTo && x.off === h.off && Math.abs(x.line - h.line) <= 14))) sets.push([h]);
  }
  const score = (s: Hit[]) => (s[0]!.off === 100 ? 6 : 0) + (s[0]!.lo <= 1 ? 3 : 0) + Math.min(s.length, 6) * 2 + (s[0]!.upTo >= 100 ? 1 : 0) - (s[0]!.upTo <= 100 && s.length === 1 ? 3 : 0);
  const best = new Map<string, Hit[]>();
  for (const s of sets) { const key = s.map((h) => `${h.upTo}:${h.off}`).join(); if (!best.has(key)) best.set(key, s); }
  return [...best.values()].sort((a, b) => score(b) - score(a));
}

function windowOf(lines: Line[]): Reading["window"] {
  const all = sentences(lines).flatMap((s) => [...s.text.matchAll(/(\d{3})\s*(?:\([^)]*\)\s*)?-?\s*(?:calendar\s+)?days?/gi)].map((m) => ({ days: +m[1]!, quote: s.text.slice(0, 400), page: s.page, good: /appl(?:y|ication)|discharge|first bill|billing statement/i.test(s.text) }))).filter((x) => x.good && x.days >= 180 && x.days <= 730);
  const best = all.find((x) => x.days === 240) ?? all[0];
  return best ? { days: best.days, quote: best.quote, page: best.page } : null;
}

import type { Found, Who } from "./types.ts";

/** Something in the policy that the lines don't show. A person looks it up before the lines are approved. */
export type Note = { id: string; kind: "picture" | "empty" | "clash" | "pays" | "limit" | "row" | "other" | "dollars" | "window" | "assets" | "home" | "services" | "old"; say: string; quote?: string; page?: number };
/** What we could find in a hospital's policy. It is a suggestion: a person checks each line against the page. */
export type Reading = { bands: Found[]; /** Other sets of bands in the same file, when the policy has more than one program. */ others: Found[][]; /** Income limits the policy names without saying how much is taken off. */ limits: { upTo: number; quote: string; page: number }[]; /** True when two parts of the policy give a different limit for free care. */ clash: boolean; window: { days: number; quote: string; page: number } | null; notes: Note[] };
type Line = { text: string; page: number };
type Range = { lo: number; hi: number; at: number; end: number };
type Hit = Found & { lo: number; line: number; poor: boolean };

const POOR = /poverty|\bFP(?:L|G|IG|GL)s?\b/i;
const MONEY_OFF = /discount|assist|write|written|reduc|charity|adjust|free|forgiv|cover|waive|off\b|relief|award|allowance/i;
/** Words that say a column holds what the patient pays, so 25% there is 75% off. */
const PAYS = /\b(?:patient|you|guarantor|family|household)s?(?:['\u2019]s?)?\s+(?:will\s+|would\s+|must\s+)?(?:pays?|owes?|responsib\w*|share|portion|cost|liabilit\w+|payment)\b|\b(?:still|left)\s+(?:owed|to pay)\b|due from (?:the )?patient/i;
const OFF_HEAD = /discount|write[- ]?off|adjust|reduc|allowance|taken off|charity|forgiv|waive/i, NOTHING = /^\(?(?:free|no charge|nothing|none|\$\s?0(?:\.00)?)\b/i;
const GROUP = /un-?insured|self-?pay|without (?:health )?insurance|(?<!under-?)insured|with (?:health )?insurance/gi;
const cellsOf = (t: string) => t.split("   ").map((c) => c.trim()), opposite = (a: Who, b: Who) => a !== "all" && b !== "all" && a !== b;
const clean = (s: string) => s.replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\u2264/g, "<=").replace(/\u2265/g, ">=").replace(/\s*(?:percent|per cent)\b/gi, "%").replace(/(\d)\s+%/g, "$1%").replace(/(\d)(?:\.0+)%/g, "$1%")
  .replace(/\b(two|three|four|five|six|2|3|4|5|6) times (?=the (?:current )?(?:federal|fpl|fpg|poverty))/gi, (_, n: string) => `${({ two: 2, three: 3, four: 4, five: 5, six: 6 } as Record<string, number>)[n.toLowerCase()] ?? n}00% of `);

/** Income ranges in a piece of text, such as "201% to 250%" or "at or below 200%". */
function ranges(given: string): Range[] {
  const t = given.replaceAll("   ", ";;;"); // a range never crosses from one column to the next
  const out: Range[] = [], free = (at: number, end: number) => !out.some((r) => at < r.end && end > r.at);
  const add = (m: RegExpMatchArray, lo: number, hi: number) => { if (hi >= 50 && hi <= 1000 && lo < hi && free(m.index!, m.index! + m[0].length)) out.push({ lo, hi, at: m.index!, end: m.index! + m[0].length }); };
  const both = /(?:between|from|above|over|greater than|exceeds?|more than|>=?|at)?\s*(\d{1,3})(?:\.\d+)?%?(?:\s*-\s*|\s+(?:to|and|through|thru)\s+|[^\d.;]{0,60}?\b(?:but|and|to|through|up to)\b[^\d.;]{0,40}?|\s*-?\s*<=?\s*)(\d{2,4})(?:\.\d+)?%/gi;
  for (const m of t.matchAll(both)) if (+m[1]! < +m[2]! && (+m[1]! === 0 || +m[1]! >= 50) && !/discount|assist|write|free|insured|self-?pay|patients? (?:up|with)/i.test(m[0])) add(m, +m[1]!, +m[2]!);
  const below = /(?:up to(?: and including)?|(?:equal to or |at or |is )?(?:less|lower|fewer) than(?: or equal to)?|(?:at or |equal to or |falls? )?(?:below|under|within)|(?:does|do|may|must|shall|can)? ?not (?:to )?(?:exceed(?:ing)?|(?:be )?(?:more|greater) than)|no (?:more|greater) than|<=?|maximum of)\s*(?:or equal to\s*)?(\d{2,4})(?:\.\d+)?%/gi;
  for (const m of t.matchAll(below)) add(m, 0, +m[1]!);
  for (const m of t.matchAll(/(\d{2,4})(?:\.\d+)?%(?:\s+(?:of\s+)?(?:the\s+)?(?:current\s+)?(?:federal\s+)?(?:poverty\s+)?(?:(?:income\s+)?(?:guidelines?|level|limit)|FP[LG])s?(?:\s*\([^)]{1,12}\))?)?,?\s*(?:or|and)\s+(?:less|below|lower|under)/gi)) add(m, 0, +m[1]!);
  return out.sort((a, b) => a.at - b.at);
}

/** How much is taken off, as words or a percentage. */
function offs(t: string, taken: Range[], table: boolean, pays = false): { off: number; at: number; end: number }[] {
  const out: { off: number; at: number; end: number }[] = [];
  for (const m of t.matchAll(/(?<![\d.])(\d{1,3})(?:\.\d+)?%/g)) {
    const at = m.index!, end = at + m[0].length, n = +m[1]!, after = t.slice(end, end + 70), before = t.slice(Math.max(0, at - 60), at);
    const pay = /(?:pays?|owes?|responsible for|pay)\s*(?:only\s*)?(?:up to\s*)?$/i.test(before);
    if (n > 100 || (n < 5 && !pays && !(pay && n === 0)) || taken.some((r) => at < r.end && end > r.at)) continue;
    if (pays) { if (n < 100) out.push({ off: 100 - n, at, end }); continue; }
    if (/^\s*(?:of|percent of)?\s*(?:the\s+)?(?:patient['’]?s?\s+|guarantor['’]?s?\s+|hospital['’]?s?\s+)?(?:current\s+)?(?:annual|yearly|family|household|gross (?:annual|family|household|income)|income|medicare|medicaid|federal|poverty|fp[lg]|agb|amounts? generally)/i.test(after)) continue;
    if (/exceed\w*\s*(?:at least\s*)?$|(?:agb|amounts generally billed)[^.;]{0,40}$/i.test(before)) continue;
    if (pay) { if (n < 100) out.push({ off: 100 - n, at, end }); continue; }
    if (table || MONEY_OFF.test(after) || MONEY_OFF.test(before)) out.push({ off: n, at, end });
  }
  for (const m of t.matchAll(/\bfree (?:medically necessary |health ?|hospital )*(?:care|of charge)|full (?:charity|write[- ]?off|financial assistance|write-?off|discount|assistance|adjustment)|no (?:charge|cost) (?:to|for)|fully (?:discounted|forgiven|covered)|\b(?:pays?|owes?) nothing/gi)) if (!out.some((o) => o.off === 100)) out.push({ off: 100, at: m.index!, end: m.index! + m[0].length });
  return out.sort((a, b) => a.at - b.at);
}

function who(t: string): Who {
  const un = /un-?insured|without insurance|self-?pay/i.test(t), ins = /(?<!un)(?<!un-)\binsured|under-?insured|\b(?:with|have|has) (?:health )?insurance|after insurance|co-?pay|deductible/i.test(t);
  return un && !ins ? "uninsured" : ins && !un && !/under-?insured/i.test(t) ? "insured" : "all";
}

/** Pairs each range with its discount: the first one after it and before the next range, or else the one just before it. */
function pairs(t: string, table: boolean, pays = false, shared = false): { lo: number; hi: number; off: number; nth: number }[] {
  const rs = ranges(t); if (!rs.length) return [];
  const os = offs(t, rs, table, pays), out: { lo: number; hi: number; off: number; nth: number }[] = [], used = new Set<number>();
  // "Free up to 300% for one group and up to 150% for the other" names the discount once.
  if (shared && os.length === 1) return rs.map((r, nth) => ({ lo: r.lo, hi: r.hi, off: os[0]!.off, nth }));
  for (const [i, r] of rs.entries()) {
    const next = rs[i + 1]?.at ?? Infinity, prev = rs[i - 1]?.end ?? -1;
    let k = os.findIndex((o, j) => !used.has(j) && o.at >= r.end && o.at < next);
    const first = os.findIndex((o, j) => !used.has(j) && o.at > prev && o.end <= r.at);
    if (first >= 0 && (k < 0 || r.at - os[first]!.end < os[k]!.at - r.end) && !table) k = first;
    if (k < 0) k = first;
    if (k >= 0) { used.add(k); out.push({ lo: r.lo, hi: r.hi, off: os[k]!.off, nth: i }); }
  }
  return out;
}

/** How each row of a table has to be read: which cells hold the discount, for whom, and whether they say what the patient pays instead. */
type Way = { pays: boolean; cols: { at: number; who: Who | null; pays: boolean }[] };
function tableWays(lines: Line[]): Map<number, Way> {
  const out = new Map<number, Way>(), rows = lines.flatMap((l, i) => { const rs = l.text.includes("   ") || l.text.length < 60 ? ranges(l.text) : []; return rs.length === 1 ? [{ i, hi: rs[0]!.hi, r: rs[0]! }] : []; });
  const first = ({ i, r }: (typeof rows)[number]) => { const t = lines[i]!.text, rest = `${t.slice(0, r.at)} ${t.slice(r.end)}`, m = /(?<![\d.])(\d{1,3})(?:\.\d+)?%/.exec(rest); return m ? +m[1]! : null; };
  for (let a = 0, b = 1; a < rows.length; a = b, b = a + 1) {
    while (b < rows.length && rows[b]!.i - rows[b - 1]!.i <= 3 && rows[b]!.hi > rows[b - 1]!.hi) b++;
    const mine = rows.slice(a, b), values = mine.map(first).filter((v) => v !== null), rising = values.length > 1 && values.every((v, k) => !k || v > values[k - 1]!), falling = values.length > 1 && values.every((v, k) => !k || v < values[k - 1]!);
    // The lines just above the table: its column names, or a caption.
    const above: string[] = []; for (let k = mine[0]!.i - 1; k >= 0 && above.length < 3; k--) { if (ranges(lines[k]!.text).length) continue; above.push(lines[k]!.text); }
    const n = cellsOf(lines[mine[0]!.i]!.text).length, head = n > 1 ? above.map(cellsOf).find((c) => c.length === n) : undefined, caption = above.slice(0, 2).some((t) => t.length < 90 && !/[.;]$/.test(t) && PAYS.test(t) && !OFF_HEAD.test(t));
    const named = (head ?? []).map((c, at) => ({ at, who: who(c), pays: PAYS.test(c), off: OFF_HEAD.test(c) })), groups = named.filter((c) => c.who !== "all"), paying = named.filter((c) => c.pays), giving = named.filter((c) => c.off && !c.pays);
    // A discount never grows with income. What a patient pays does.
    const pays = rising && !giving.length ? true : !falling && !giving.length && (paying.length > 0 || caption);
    const cols = groups.length > 1 && new Set(groups.map((c) => c.who)).size > 1 ? groups.map((c) => ({ at: c.at, who: c.who, pays })) : paying.length && giving.length ? [{ at: giving[0]!.at, who: null, pays: false }] : paying.length && pays ? [{ at: paying[0]!.at, who: null, pays: true }] : [];
    if (pays || cols.length) for (const r of mine) out.set(r.i, { pays, cols });
  }
  return out;
}
function cellOff(cell: string | undefined, pays: boolean): number | null {
  if (cell === undefined) return null; if (NOTHING.test(cell)) return 100;
  const m = /^\(?(\d{1,3})(?:\.\d+)?%/.exec(cell), n = m ? +m[1]! : null; return n === null || n > 100 ? null : (pays ? 100 - n : n) || null;
}

/** Rules that change who gets help, and that we only point at. */
const RULES: [Note["kind"], RegExp, string][] = [
  ["assets", /\bassets?\b|\bsavings\b|net worth|bank (?:accounts?|balances?)/i, "It says something about savings or other assets."],
  ["home", /\bresid(?:e|es|ents?|ence|ency|ing)\b|service area|\blives? in\b|\bcount(?:y|ies)\b/i, "It says something about where a patient must live."],
  ["services", /(?=.*(?:service|procedure|surgery|care\b|provider|physician|doctor))(?:.*(?:\bnot (?:be )?(?:covered|included|eligible)|\bexclu(?:de|des|ded|ding|sions?)\b|cosmetic|\belective\b))/i, "It names services or doctors that it doesn't cover."],
];

export function readPolicy(pages: string[][], seen: { pictures: number[]; empty: number[] } = { pictures: [], empty: [] }): Reading {
  const lines: Line[] = pages.flatMap((p, i) => p.map((text) => ({ text: clean(text), page: i + 1 }))), hits: Hit[] = [];
  const near = (i: number, back = 14) => lines.slice(Math.max(0, i - back), i + 3).some((l) => POOR.test(l.text));
  // Rows of a table: the range and the discount are on one line.
  const ways = tableWays(lines); let turned: Line | null = null;
  lines.forEach((l, i) => {
    const table = l.text.includes("   ") || l.text.length < 60, way = ways.get(i);
    if (!table || !near(i)) return;
    if (way?.cols.length) {
      const [r] = ranges(l.text), cells = cellsOf(l.text), got = way.cols.map((c) => ({ ...c, off: cellOff(cells[c.at], c.pays) }));
      if (got.some((c) => c.off !== null)) { for (const c of got) if (c.off !== null) { if (c.pays) turned ??= l; hits.push({ upTo: r!.hi, lo: r!.lo, off: c.off, who: c.who ?? who(l.text), quote: l.text.replace(/ {2,}/g, " | "), page: l.page, line: i, poor: true }); } return; }
    }
    for (const p of pairs(l.text, true, way?.pays)) { if (way?.pays) turned ??= l; hits.push({ upTo: p.hi, lo: p.lo, off: p.off, who: who(l.text), quote: l.text.replace(/ {2,}/g, " | "), page: l.page, line: i, poor: true }); }
  });
  // Tables that run across: a row of ranges above or below a row of discounts.
  hits.push(...across(lines, near, (l) => { turned ??= l; }));
  // Sentences, joined over line breaks.
  for (const s of sentences(lines)) if (POOR.test(s.text)) {
    const named = [...s.text.matchAll(GROUP)].map((m) => who(m[0])), each = named.length > 1 && new Set(named).size > 1 && named.length === ranges(s.text).length;
    for (const p of pairs(s.text, false, false, each)) hits.push({ upTo: p.hi, lo: p.lo, off: p.off, who: each ? named[p.nth]! : who(s.text), quote: s.text.slice(0, 400), page: s.page, line: s.line, poor: true });
  }
  const sets = ladders(hits), best = sets[0], limits: Reading["limits"] = [];
  // A lower discount for one group, written as its own program further on, continues the same set.
  for (const s of best ? sets.slice(1) : []) if (s.length === 1 && s[0]!.who !== "all" && s[0]!.upTo > best!.at(-1)!.upTo && s[0]!.off < best!.at(-1)!.off && Math.abs(s[0]!.line - best!.at(-1)!.line) < 60) { best!.push(s[0]!); sets.splice(sets.indexOf(s), 1); break; }
  for (const s of sentences(lines)) if (POOR.test(s.text)) for (const x of ranges(s.text)) if (!hits.some((h) => h.upTo === x.hi) && !limits.some((l) => l.upTo === x.hi)) limits.push({ upTo: x.hi, quote: s.text.slice(0, 400), page: s.page });
  // Patients with and without insurance can have a set of lines each.
  const only = (s: Hit[]) => (s.every((h) => h.who === s[0]!.who) ? s[0]!.who : "all"), other = best ? sets.slice(1).find((s) => opposite(only(s), only(best))) : undefined;
  if (best && other) { sets.splice(sets.indexOf(other), 1); const two = [...best, ...other].sort((a, b) => Number(a.who === "insured") - Number(b.who === "insured") || a.upTo - b.upTo); best.splice(0, best.length, ...two); }
  const freeOf = (s: Hit[], fits: (w: Who) => boolean = () => true) => s.filter((h) => h.off === 100 && h.lo <= 1 && fits(h.who)).sort((a, b) => b.upTo - a.upTo)[0];
  const second = best && sets.slice(1).flatMap((s) => { const f = freeOf(s), m = f && freeOf(best, (w) => !opposite(w, f.who)); return f && m && f.upTo > 100 && Math.abs(f.upTo - m.upTo) > 1 ? [[m, f] as const] : []; })[0], clash = !!second;
  const strip = (l: Hit[]): Found[] => l.filter((h, i) => l[i + 1]?.off !== h.off || l[i + 1]!.who !== h.who).map(({ upTo, off, who, quote, page }) => ({ upTo, off, who, quote, page }));
  const bands = strip(sets[0] ?? []), others = sets.slice(1, 4).map(strip), window = windowOf(lines), notes: Note[] = [];
  const say = (kind: Note["kind"], text: string, l?: { quote: string; page: number }) => { notes.push({ id: `${kind}-${notes.filter((n) => n.kind === kind).length + 1}`, kind, say: text, ...(l ? { quote: l.quote.replace(/ {2,}/g, " | ").slice(0, 400), page: l.page } : {}) }); }, list = (p: number[]) => `${p.length > 1 ? "Pages" : "Page"} ${p.join(", ")} ${p.length > 1 ? "have" : "has"}`;
  if (seen.empty.length) say("empty", `${list(seen.empty)} no text that we can read. It may be a scan.`);
  if (seen.pictures.length) say("picture", `${list(seen.pictures)} a picture. We can't read what is in it, such as a table of discounts.`);
  if (second) say("clash", `It gives two limits for free care: ${second[0].upTo}% on page ${second[0].page} and ${second[1].upTo}% on page ${second[1].page}. Ask the hospital which one is right.`, second[1]);
  if (turned) say("pays", "This table says what the patient pays. We turned it into what is taken off, so paying 25% is shown as 75% off.", { quote: (turned as Line).text, page: (turned as Line).page });
  const inBands = (b: Found) => bands.some((x) => x.upTo === b.upTo && x.off === b.off && !opposite(x.who, b.who)), same = (q: string) => second?.[1].quote === q;
  for (const o of others) { const more = o.filter((b) => !inBands(b) && !same(b.quote)); if (more.length) say("other", `It has more lines that we left out: ${more.map((b) => `${b.off === 100 ? "free care" : `${b.off}% off`} up to ${b.upTo}%`).join(", ")}.`, more[0]); }
  for (const l of limits.slice(0, 5)) say("limit", `It names a limit of ${l.upTo}%, and we can't tell how much is taken off.`, l);
  const known = new Set([...hits.map((h) => h.upTo), ...limits.map((l) => l.upTo)]);
  lines.forEach((l, i) => { const rs = l.text.includes("   ") && near(i) ? ranges(l.text) : []; if (rs.length && !rs.some((r) => known.has(r.hi)) && notes.filter((n) => n.kind === "row").length < 5) say("row", "We can't read this row of a table.", { quote: l.text, page: l.page }); });
  const sums = lines.filter((l) => (l.text.match(/\$\s?\d{1,3},\d{3}/g)?.length ?? 0) > 1); if (sums.length > 1) say("dollars", "It lists incomes in dollars. We read only percentages of the poverty guideline.", { quote: sums[0]!.text, page: sums[0]!.page });
  const all = sentences(lines); for (const [kind, rule, text] of RULES) { const at = all.filter((s) => rule.test(s.text)); if (at.length) { const more = [...new Set(at.slice(1).map((s) => s.page))].filter((p) => p !== at[0]!.page); say(kind, `${text} We don't use it.${more.length ? ` Also on page ${more.join(", ")}.` : ""}`, { quote: at[0]!.text, page: at[0]!.page }); } }
  if (!window) say("window", "We found no number of days in which patients can apply. Look it up, and type it under Days to apply.");
  return { bands, others, limits: limits.slice(0, 5), clash, window, notes };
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
function across(lines: Line[], near: (i: number, back?: number) => boolean, turned: (l: Line) => void): Hit[] {
  const out: Hit[] = [], nums = (t: string) => [...t.matchAll(/(?<![\d.])(\d{1,4})(?:\.\d+)?%/g)].map((m) => +m[1]!);
  const join = (a: string, b: string) => `${a.replace(/ {2,}/g, " | ")} / ${b.replace(/ {2,}/g, " | ")}`;
  lines.forEach((l, i) => {
    const flip = (row: number[], named: boolean) => { const up = row.length > 1 && row.every((n, x) => !x || n > row[x - 1]!); if (!up && !(named && row.some((n, x) => x > 0 && n !== row[x - 1]! && n > row[x - 1]!))) return row; turned(l); return row.map((n) => 100 - n); };
    const plain = l.text.split("   ").map((c) => /^\(?(\d{1,3})(?:\.\d+)?%\)?$/.exec(c.trim())?.[1]), above = ranges(lines[i - 1]?.text ?? "");
    if (plain.length > 1 && plain.every(Boolean) && above.length === plain.length && near(i)) { const vals = flip(plain.map(Number), false); above.forEach((a, x) => vals[x] && out.push({ upTo: a.hi, lo: a.lo, off: vals[x]!, who: "all", quote: join(lines[i - 1]!.text, l.text), page: l.page, line: i, poor: true })); return; }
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
    const pays = PAYS.test(l.text); if ((!pays && !/discount|reduction|adjust|write|assistance|allowance/i.test(l.text)) || ranges(l.text).length) return;
    const said = nums(l.text); if (said.length < 3 || said.some((n) => n > 100)) return; const off = pays ? flip(said, true) : said; if (off.length < 3 || off.some((n) => n > 100) || !near(i)) return;
    for (let k = 1; k <= 14; k++) for (const j of [i - k, i + k]) {
      const row = lines[j]; if (!row || (ranges(row.text).length < 3 && (row.text.match(/%\s*-(?=\s|$)/g)?.length ?? 0) > 1)) continue; // only the lower ends of ranges split over two lines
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
      return !s.some((x) => opposite(x.who, h.who)) && h.line - last.line <= 14 && h.upTo > last.upTo && h.off <= last.off && (h.lo === 0 || Math.abs(h.lo - last.upTo) <= 2);
    });
    if (at) at.push(h); else if (!sets.some((s) => s.some((x) => x.upTo === h.upTo && x.off === h.off && !opposite(x.who, h.who) && Math.abs(x.line - h.line) <= 14))) sets.push([h]);
  }
  const score = (s: Hit[]) => (s[0]!.off === 100 ? 6 : 0) + (s[0]!.lo <= 1 ? 3 : 0) + Math.min(s.length, 6) * 2 + (s[0]!.upTo >= 100 ? 1 : 0) - (s[0]!.upTo <= 100 && s.length === 1 ? 3 : 0);
  const best = new Map<string, Hit[]>();
  for (const s of sets) { const key = s.map((h) => `${h.upTo}:${h.off}${opposite(h.who, "insured") ? "u" : opposite(h.who, "uninsured") ? "i" : ""}`).join(); if (!best.has(key)) best.set(key, s); }
  return [...best.values()].sort((a, b) => score(b) - score(a));
}

function windowOf(lines: Line[]): Reading["window"] {
  const all = sentences(lines).flatMap((s) => [...s.text.matchAll(/(\d{3})\s*(?:\([^)]*\)\s*)?-?\s*(?:calendar\s+)?days?/gi)].map((m) => ({ days: +m[1]!, quote: s.text.slice(0, 400), page: s.page, good: /appl(?:y|ication)|discharge|first bill|billing statement/i.test(s.text) }))).filter((x) => x.good && x.days >= 180 && x.days <= 730);
  const best = all.find((x) => x.days === 240) ?? all[0];
  return best ? { days: best.days, quote: best.quote, page: best.page } : null;
}

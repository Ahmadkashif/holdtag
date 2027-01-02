import { line, share } from "./data/poverty.ts";
import type { Band, Family, Place, Policy } from "./types.ts";

export const DAY = 86_400_000;
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** 26 CFR 1.501(r)-6, and -1(b)(3) for the time to apply, read 2027-01-02. For non-profit hospitals. */
export const federal = {
  link: "https://www.law.cornell.edu/cfr/text/26/1.501%28r%29-6", cite: "26 CFR 1.501(r)-6", read: "2027-01-02",
  /** Days from the first bill after discharge before credit reporting, a lawsuit, a lien or garnishing may start. */
  hold: 120,
  /** Days from that bill in which the hospital must still take an application. A later deadline in its written notice counts instead. */
  apply: 240,
};

export type Check = {
  /** Income as a percentage of the poverty guideline, shown rounded up. */
  share: number;
  /** The line of the policy this family's answers fall on, or null when the policy lists none. */
  band: Band | null;
  /** The highest yearly income listed for a family of this size and kind of cover, and for free care. Null when none is listed. */
  listedTo: number | null; freeTo: number | null;
  /** What would be left to pay if the hospital agrees, in cents. */
  left: number;
};

const fits = (b: Band, f: Family) => b.who === "all" || (b.who === "insured") === f.insured;

/** Lays what the patient said beside the hospital's own policy. It says where the answers fall. It never says that someone won't get help. */
export function check(policy: Policy, family: Family, balanceCents: number, place: Place = "states"): Check {
  const mine = policy.bands.filter((b) => fits(b, family)).sort((a, b) => a.upTo - b.upTo);
  const exact = share(family.income, family.people, place), band = mine.find((b) => exact <= b.upTo + 1e-9) ?? null;
  const dollars = (b?: Band) => (b ? Math.floor((line(family.people, place) * b.upTo) / 100) : null);
  return { share: Math.max(0, Math.ceil(exact - 1e-9)), band, listedTo: dollars(mine.at(-1)), freeTo: dollars(mine.filter((b) => b.off === 100).at(-1)), left: band ? Math.round((balanceCents * (100 - band.off)) / 100) : balanceCents };
}

export type Gate = "ask" | "late" | "undated" | "nopolicy";
export type Dates = { gate: Gate; /** Last day of the listed time to apply. */ applyBy: string | null; /** First day on which the federal rule lets a non-profit hospital's collector start the listed steps. */ stepsFrom: string | null; daysLeft: number | null };

/** What to do with a new placement before anyone is called. `notice` is the deadline in the hospital's written notice, when it is known. */
export function gate(firstBill: string | null, policy: Policy | null, nonprofit: boolean, today: string, notice: string | null = null): Dates {
  const days = policy ? Math.max(policy.windowDays, nonprofit ? federal.apply : 0) : nonprofit ? federal.apply : 0;
  const later = (a: string, b: string | null) => (b && b > a ? b : a), applyBy = firstBill && days ? later(addDays(firstBill, days), notice) : null, stepsFrom = firstBill && nonprofit ? later(addDays(firstBill, federal.hold), notice && addDays(notice, 1)) : null;
  const daysLeft = applyBy ? Math.round((Date.parse(applyBy) - Date.parse(today)) / DAY) : null;
  return { gate: !policy ? "nopolicy" : !firstBill ? "undated" : daysLeft !== null && daysLeft < 0 ? "late" : "ask", applyBy, stepsFrom, daysLeft };
}

/** What is wrong with a set of bands, in words. Empty when it can be used. */
export function problems(bands: Band[]): string[] {
  const out: string[] = [];
  if (!bands.length) out.push("Add at least one line, such as free care up to 200%.");
  for (const group of ["insured", "uninsured"] as const) {
    const mine = bands.filter((b) => b.who === "all" || b.who === group).sort((a, b) => a.upTo - b.upTo);
    if (mine.some((b, i) => i > 0 && b.upTo === mine[i - 1]!.upTo)) out.push(`Two lines for ${group} patients end at the same income.`);
    if (mine.some((b, i) => i > 0 && b.off > mine[i - 1]!.off)) out.push(`For ${group} patients, a higher income gets a bigger discount. Check the order.`);
  }
  return out;
}

import type { Place } from "../types.ts";
/** 2026 HHS poverty guidelines, 91 FR 1797, in effect from January 13, 2026, read 2027-01-02. A year's income in dollars for one person, and for each person more. */
export const poverty = {
  year: 2026, from: "2026-01-13", link: "https://www.govinfo.gov/content/pkg/FR-2026-01-15/html/2026-00755.htm", read: "2027-01-02",
  states: { first: 15_960, more: 5_680 }, AK: { first: 19_950, more: 7_100 }, HI: { first: 18_360, more: 6_530 },
} as const;
export const line = (people: number, place: Place = "states") => poverty[place].first + (people - 1) * poverty[place].more;
/** Income as a share of the guideline. Never rounded down, so nobody lands in a better band by rounding. */
export const share = (income: number, people: number, place: Place = "states") => (income / line(people, place)) * 100;

/** Who a line of a policy is for. */
export type Who = "all" | "uninsured" | "insured";
/** Income up to this share of the poverty guideline gets this much taken off. Bands are kept in order, lowest first. */
export type Band = { upTo: number; off: number; who: Who };
export type Found = Band & { quote: string; page: number };
export type Policy = { bands: Band[]; /** Days from the first bill in which the hospital takes applications. */ windowDays: number };
export type Place = "states" | "AK" | "HI";
/** What the patient says. Income is for a year, before tax. */
export type Family = { people: number; income: number; insured: boolean };

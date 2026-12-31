import { describe, expect, it } from "vitest";
import { readPolicy } from "@/engine/read";
const read = (...lines: string[]) => readPolicy([lines]);
const pairs = (r: ReturnType<typeof read>) => r.bands.map((b) => [b.upTo, b.off]);
// Made-up policies in the layouts that real ones use.
describe("readPolicy", () => {
  it("reads sentences", () => expect(pairs(read("Patients whose income is at or below 200% of the Federal Poverty Level will receive a 100% discount.", "Patients whose income is between 201% and 300% of the Federal Poverty Level will receive a", "75% discount."))).toEqual([[200, 100], [300, 75]]));
  it("reads a table with who each row is for", () => expect(read("Federal poverty level   Discount   Patients", "< 200%   100%   Uninsured and Insured", "200% - 300%   60%   Uninsured").bands).toMatchObject([{ upTo: 200, off: 100, who: "all" }, { upTo: 300, off: 60, who: "uninsured" }]));
  it("reads a table that runs across", () => expect(pairs(read("Poverty Level   100%   200%   300%   400%", "Reduction Percent   100%   75%   50%   25%"))).toEqual([[100, 100], [200, 75], [300, 50], [400, 25]]));
  it("reads a discount under each column", () => expect(pairs(read("Family Size   200% FPL   200% to 300% FPL", "(100% discount)   (50% discount)"))).toEqual([[200, 100], [300, 50]]));
  it("reads rows named by group", () => expect(pairs(read("FPL %   400%   450%   500%", "Uninsured   100%   95%   90%"))).toEqual([[400, 100], [450, 95], [500, 90]]));
  it("reads free care and times the guideline", () => expect(pairs(read("Families at or below 2 times the federal poverty guideline receive free care."))).toEqual([[200, 100]]));
  it("does not take other percentages for discounts", () => expect(pairs(read("The AGB percentage is 42%. Bills over 25% of family income may be reviewed.", "The poverty level is updated each year."))).toEqual([]));
  it("names a limit it can't pair with a discount", () => expect(read("Residents with income at or below 300% of the federal poverty level may be eligible for assistance.").limits).toMatchObject([{ upTo: 300 }]));
  it("notices when a policy disagrees with itself", () => expect(read("Income at or below 200% of the poverty level receives free care.", ...Array(20).fill("Other text here."), "Income at or below 300% of the poverty level receives free care.").clash).toBe(true));
  it("finds the time to apply", () => { expect(read("You may apply for up to 240 days after the first post-discharge bill.").window).toMatchObject({ days: 240, page: 1 }); expect(read("Interest runs for 240 days.").window).toBeNull(); });
});

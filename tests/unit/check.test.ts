import { describe, expect, it } from "vitest";
import { check, gate, problems } from "@/engine/check";
import { line, share } from "@/engine/data/poverty";
import type { Policy, Who } from "@/engine/types";
const b = (upTo: number, off: number, who: Who = "all") => ({ upTo, off, who });
const policy: Policy = { bands: [b(200, 100), b(300, 60, "uninsured"), b(400, 40, "uninsured")], windowDays: 240 };
describe("poverty guidelines", () => {
  // Every figure printed in the 2026 notice.
  it.each([["states", [15960, 21640, 27320, 33000, 38680, 44360, 50040, 55720]], ["AK", [19950, 27050, 34150, 41250, 48350, 55450, 62550, 69650]], ["HI", [18360, 24890, 31420, 37950, 44480, 51010, 57540, 64070]]] as const)("%s", (place, want) => {
    expect(want.map((_, i) => line(i + 1, place))).toEqual([...want]);
  });
  it("is never rounded down", () => expect(share(66_001, 4)).toBeGreaterThan(200));
});
describe("check", () => {
  it("puts a family of four on $41,000 on the free line", () => { const c = check(policy, { people: 4, income: 41_000, insured: false }, 234_000); expect(c).toMatchObject({ share: 125, left: 0, freeTo: 66_000, listedTo: 132_000 }); expect(c.band?.off).toBe(100); });
  it("keeps the exact limit in and one dollar more out", () => { expect(check(policy, { people: 4, income: 66_000, insured: false }, 100).band?.off).toBe(100); expect(check(policy, { people: 4, income: 66_001, insured: false }, 10_000)).toMatchObject({ band: { off: 60 }, left: 4000, share: 201 }); });
  it("leaves out lines for people without insurance when the patient has it", () => expect(check(policy, { people: 4, income: 70_000, insured: true }, 10_000)).toMatchObject({ band: null, listedTo: 66_000, left: 10_000 }));
  it("uses Alaska's and Hawaii's own figures", () => { const f = { people: 1, income: 37_000, insured: false }; expect(check(policy, f, 1, "states").band?.off).toBe(60); expect(check(policy, f, 1, "AK").band?.off).toBe(100); expect(check(policy, { ...f, income: 36_720 }, 1, "HI").band?.off).toBe(100); });
  it("takes no income at all as the lowest line", () => expect(check(policy, { people: 1, income: 0, insured: false }, 5000)).toMatchObject({ share: 0, left: 0 }));
});
describe("gate", () => {
  const today = "2026-12-31";
  it("asks while the hospital still takes applications", () => expect(gate("2026-09-01", policy, true, today)).toEqual({ gate: "ask", applyBy: "2027-04-29", stepsFrom: "2026-12-30", daysLeft: 119 }));
  it("keeps the last day in", () => { expect(gate("2026-05-05", policy, true, today)).toMatchObject({ gate: "ask", daysLeft: 0 }); expect(gate("2026-05-04", policy, true, today).gate).toBe("late"); });
  it("never uses less than the federal 240 days for a non-profit", () => { const short = { ...policy, windowDays: 90 }; expect(gate("2026-06-01", short, true, today).gate).toBe("ask"); expect(gate("2026-06-01", short, false, today).gate).toBe("late"); });
  it("stops at a missing policy or date", () => { expect(gate("2026-09-01", null, true, today).gate).toBe("nopolicy"); expect(gate(null, policy, true, today)).toMatchObject({ gate: "undated", applyBy: null }); });
});
describe("problems", () => {
  it("accepts separate lines for the two groups", () => expect(problems([b(200, 100), b(300, 60, "uninsured"), b(300, 30, "insured")])).toEqual([]));
  it("refuses an empty list, a repeat and a rising discount", () => { expect(problems([])).toHaveLength(1); expect(problems([b(200, 100), b(200, 50)]).join()).toMatch(/same income/); expect(problems([b(200, 50), b(300, 75, "insured")]).join()).toMatch(/bigger discount/); });
});

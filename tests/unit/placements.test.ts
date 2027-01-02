import { describe, expect, it } from "vitest";
import { cents, day, guess, readRows, table } from "@/engine/placements";
const text = 'Account #,Patient Name,DOB,Balance Due,First Statement Date,Facility,Insured\nA1,"Sample, Jordan",03/09/1980,"$2,340.00",9/1/2026,Example General,N\nA2,Riley Example,1975-12-01,88.5,,Example General,Yes\nA2,Riley Example,1975-12-01,88.5,,Example General,\nA3,Morgan Test,31/31/1980,10,,,\nA4,Casey Test,1/1/1980,0,,,\nA5,Avery Test,1/1/1980,12,1/5/2027,,\n';
describe("placement files", () => {
  it("finds the columns and reads the rows", () => {
    const t = table(text), map = guess(t[0]!); expect(map).toEqual({ ref: 0, patient: 1, born: 2, balance: 3, firstBill: 4, hospital: 5, insured: 6 });
    const r = readRows(t, map, "2026-12-31");
    expect(r.good).toEqual([{ ref: "A1", patient: "Sample, Jordan", born: "1980-03-09", balanceCents: 234_000, firstBill: "2026-09-01", hospital: "Example General", insured: false, notice: null }, { ref: "A2", patient: "Riley Example", born: "1975-12-01", balanceCents: 8850, firstBill: null, hospital: "Example General", insured: true, notice: null }]);
    expect(r.bad.map((b) => b.line)).toEqual([4, 5, 6, 7]);
  });
  it("reads tabs, semicolons and quotes with line breaks", () => { expect(table("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]); expect(table('a;b\n"x\ny";"say ""hi"""')).toEqual([["a", "b"], ["x\ny", 'say "hi"']]); });
  it("reads days and money, and refuses nonsense", () => { expect([day("2/29/2024"), day("2/29/2025"), day("03-09-26"), day("soon")]).toEqual(["2024-02-29", null, "2026-03-09", null]); expect([cents("$1,234.5"), cents("-5"), cents("1.234")]).toEqual([123_450, null, null]); });
});

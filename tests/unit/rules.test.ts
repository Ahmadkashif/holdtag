// What the federal rule, the 2026 notice and a hospital's own words ask of the engine.
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { gate } from "@/engine/check";
import { poverty } from "@/engine/data/poverty";
import { pdfPages } from "@/engine/pages";
import { guess, readRows, table } from "@/engine/placements";
import { readPolicy } from "@/engine/read";
import type { Policy } from "@/engine/types";

const policy: Policy = { bands: [{ upTo: 200, off: 100, who: "all" }], windowDays: 240 }, today = "2027-01-02";
const read = (...lines: string[]) => readPolicy([lines]), rows = (r: ReturnType<typeof read>) => r.bands.map((b) => [b.upTo, b.off, b.who]), kinds = (r: ReturnType<typeof read>) => r.notes.map((n) => n.kind);

describe("the time to apply, 26 CFR 1.501(r)-1(b)(3)", () => {
  it("ends at the deadline in the hospital's written notice when that is later than day 240", () => {
    expect(gate("2026-04-01", policy, true, today)).toMatchObject({ gate: "late", applyBy: "2026-11-27" });
    expect(gate("2026-04-01", policy, true, today, "2027-01-20")).toMatchObject({ gate: "ask", applyBy: "2027-01-20", daysLeft: 18 });
    expect(gate("2026-04-01", policy, true, today, "2027-01-02")).toMatchObject({ gate: "ask", daysLeft: 0 }); expect(gate("2026-04-01", policy, true, today, "2027-01-01").gate).toBe("late");
  });
  it("is never shortened by a notice", () => expect(gate("2026-09-01", policy, true, today, "2026-12-01")).toMatchObject({ gate: "ask", applyBy: "2027-04-29" }));
  it("lets the listed steps start only after both day 120 and the notice's deadline", () => { expect(gate("2026-04-01", policy, true, today, "2027-01-20").stepsFrom).toBe("2027-01-21"); expect(gate("2026-09-01", policy, true, today, "2026-10-15").stepsFrom).toBe("2026-12-30"); });
  it("has the day on which the 2026 guidelines took effect", () => expect(poverty.from).toBe("2026-01-13"));
});

describe("a placement file", () => {
  const head = "Account,Patient,DOB,Balance,First bill,Hospital,Notice deadline", at = (...lines: string[]) => { const t = table([head, ...lines].join("\n")); return readRows(t, guess(t[0]!), today); };
  it("keeps the same number at two hospitals, and leaves out the second one at the same hospital", () => {
    const r = at("T-1,Ann Sample,1980-01-01,10,,One Hospital", "T-1,Ben Sample,1980-01-01,20,,Two Hospital", "T-1,Ann Sample,1980-01-01,30,, one hospital ");
    expect(r.good.map((g) => [g.ref, g.hospital])).toEqual([["T-1", "One Hospital"], ["T-1", "Two Hospital"]]); expect(r.bad).toMatchObject([{ line: 4, ref: "T-1", twice: true }]);
  });
  it("asks for four digits when a birth year can be this century or the last one", () => {
    const born = (d: string) => { const r = at(`A,Ann Sample,${d},10,,One`); return r.good[0]?.born ?? r.bad[0]!.what; };
    expect(born("3/9/26")).toMatch(/1926 or 2026.*four digits/); expect(born("3/9/17")).toMatch(/1917 or 2017/); expect(born("3/9/27")).toBe("1927-03-09");
    expect([born("3/9/28"), born("3/9/80"), born("3/9/05"), born("3/9/1926"), born("2026-03-09")]).toEqual(["1928-03-09", "1980-03-09", "2005-03-09", "1926-03-09", "2026-03-09"]);
  });
  it("reads the notice's deadline, and names the line when it can't", () => { const r = at("A,Ann Sample,1980-01-01,10,2026-04-01,One,1/20/2027", "B,Ben Sample,1980-01-01,10,2026-04-01,One,soon"); expect(r.good).toMatchObject([{ ref: "A", notice: "2027-01-20" }]); expect(r.bad).toMatchObject([{ line: 3, ref: "B", hospital: "One" }]); });
});

describe("the policy reader", () => {
  it("reads a limit for each kind of cover", () => {
    const want = [[300, 100, "uninsured"], [150, 100, "insured"]];
    for (const r of [read("Uninsured patients with income at or below 300% of the federal poverty level receive free care.", "Insured patients with income at or below 150% of the federal poverty level receive free care."),
      read("Free care is given up to 300% of the federal poverty level for uninsured patients and up to 150% for insured patients."),
      read("Uninsured patients with income up to 300% and insured patients with income up to 150% of the federal poverty level receive free care."),
      read("Federal poverty level   Discount   Patients", "Up to 300%   100%   Uninsured", "Up to 150%   100%   Insured")]) { expect(rows(r)).toEqual(want); expect(r.clash).toBe(false); }
  });
  it("reads a column for each kind of cover", () => expect(rows(read("Federal poverty level   Uninsured   Insured", "Up to 200%   100%   100%", "201% - 300%   60%   30%"))).toEqual([[200, 100, "uninsured"], [300, 60, "uninsured"], [200, 100, "insured"], [300, 30, "insured"]]));
  it("turns what the patient pays into what is taken off", () => {
    const want = [[200, 100, "all"], [250, 75, "all"], [300, 60, "all"]];
    for (const r of [read("Federal poverty level   Patient pays", "Up to 200%   0%", "201% - 250%   25%", "251% - 300%   40%"), read("Income, federal poverty level   You pay", "0% - 200%   $0", "201% - 250%   25%", "251% - 300%   40% of charges"),
      read("Amount the patient owes, by federal poverty level", "Up to 200%   0%", "201% - 250%   25%", "251% - 300%   40%"), read("Federal poverty level   Percentage", "Up to 200%   0%", "201% - 250%   25%", "251% - 300%   40%"),
      read("Federal poverty level   up to 200%   201% - 250%   251% - 300%", "Patient pays   0%   25%   40%"), read("Patients up to 200% of the federal poverty level pay 0% of charges.", "Patients from 201% to 250% of the federal poverty level pay 25%.", "Patients from 251% to 300% of the federal poverty level pay 40%."), read("Federal poverty level   Patient pays   Discount", "Up to 200%   0%   100%", "201% - 250%   25%   75%", "251% - 300%   40%   60%")]) expect(rows(r)).toEqual(want);
    expect(kinds(read("Federal poverty level   Patient pays", "Up to 200%   0%", "201% - 250%   25%"))).toContain("pays"); expect(kinds(read("Federal poverty level   Discount", "Up to 200%   100%", "201% - 250%   75%"))).not.toContain("pays");
  });
  it("names both limits when a policy gives two for free care", () => { const r = read("Income at or below 200% of the poverty level receives free care.", ...Array(20).fill("Other text here."), "Income at or below 250% of the poverty level receives free care."); expect(r.notes.find((n) => n.kind === "clash")!.say).toMatch(/200%.*250%|250%.*200%/); });
  it.each([["assets", "Patients with more than $10,000 in savings or other assets do not qualify."], ["home", "Applicants must be residents of Sample County to receive assistance."], ["services", "Cosmetic surgery and other elective services are not covered by this policy."]])("says that it didn't use a rule about %s", (kind, text) => {
    const r = read("Income at or below 200% of the poverty level receives free care.", text, "You may apply for up to 240 days after the first billing statement."); expect(kinds(r)).toEqual([kind]); expect(r.notes[0]!.quote).toContain(text.slice(0, 30));
  });
  it("says when it found no time to apply, a limit without a discount, or incomes in dollars", () => {
    expect(kinds(read("Income at or below 200% of the poverty level receives free care."))).toEqual(["window"]);
    expect(kinds(read("Income at or below 200% of the poverty level receives free care.", "Patients with income at or below 350% of the federal poverty level may be eligible for assistance."))).toContain("limit");
    expect(kinds(read("Household size   Free care   Half off", "1   $31,920   $47,880", "2   $43,280   $64,920", "3   $54,640   $81,960"))).toContain("dollars");
  });
  it("has nothing to add about a plain policy", () => expect(read("Federal poverty level   Discount", "Up to 200%   100%", "201% - 300%   60%", "You may apply for up to 240 days after the first billing statement.").notes).toEqual([]));
  it("says which pages hold a picture or no text", async () => {
    const pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica), image = await pdf.embedPng(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
    const one = pdf.addPage([612, 792]), two = pdf.addPage([612, 792]), three = pdf.addPage([612, 792]); one.drawText("Income at or below 200% of the poverty level receives free care.", { x: 50, y: 700, size: 10, font: f }); one.drawImage(image, { x: 50, y: 740, width: 90, height: 30 });
    two.drawText("The table below lists every discount.", { x: 50, y: 700, size: 10, font: f }); two.drawImage(image, { x: 50, y: 400, width: 420, height: 200 }); three.drawImage(image, { x: 0, y: 0, width: 612, height: 792 });
    const p = await pdfPages(await pdf.save()); expect([p.pictures, p.empty]).toEqual([[2], [3]]);
    const r = readPolicy(p.lines, p); expect(r.notes.filter((n) => ["picture", "empty"].includes(n.kind)).map((n) => n.say)).toEqual([expect.stringMatching(/Page 3 .*no text/), expect.stringMatching(/Page 2 .*picture/)]);
  });
});

import { afterEach, expect, test, vi } from "vitest";
import { type Person, signUp } from "./helpers";
import { account, contact, family } from "./made";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in Tokyo, and still January 14 in Chicago. An agency that moves its zone west keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14", BEFORE = "2027-01-13";
const EARLY = [400, "That day is before the step that came first."], AHEAD = [400, "That day is in the future."], FINE = [200, ""];
const move = (p: Person, zone: string) => p.ok("PUT", "/api/workspace/zone", { zone });
async function start(bill = "2026-12-05") { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-14T20:00:00Z") }); const p = await signUp(); await move(p, "Asia/Tokyo"); return { p, a: await account(p, { bill }) }; }
const going = (p: Person, id: string) => async (body: object) => { const r = await p.call("PATCH", `/api/accounts/${id}`, body); return [r.status, r.ok ? "" : (await r.json()).error]; };
const read = async (p: Person, id: string) => (await p.ok("GET", `/api/accounts/${id}`)).account;

test("after a move west, today is taken for the papers and for the decision", async () => {
  const { p, a } = await start(), go = going(p, a.id), sent = (on: string) => go({ do: "sent", on, how: "email" }), decided = (on: string) => go({ do: "decided", on, what: "free", owedCents: null });
  for (const b of [{ do: "phone", ...family }, { do: "apply", ...contact }]) expect(await go(b)).toEqual(FINE);
  await move(p, "America/Chicago");
  expect([await sent(BEFORE), await sent(SAVED), await sent(TODAY)]).toEqual([EARLY, AHEAD, FINE]);
  expect(await read(p, a.id)).toMatchObject({ held_on: SAVED, sent_on: TODAY });
  expect([await decided(BEFORE), await decided(SAVED), await decided(TODAY)]).toEqual([EARLY, AHEAD, FINE]);
  expect(await read(p, a.id)).toMatchObject({ held_on: SAVED, sent_on: TODAY, decided_on: TODAY });
});
test("the decision on papers that were sent on the saved day can be written down today", async () => {
  const { p, a } = await start(), go = going(p, a.id), decided = (on: string) => go({ do: "decided", on, what: "no", owedCents: null });
  for (const b of [{ do: "phone", ...family }, { do: "apply", ...contact }, { do: "sent", on: SAVED, how: "email" }]) expect(await go(b)).toEqual(FINE);
  await move(p, "America/Chicago");
  expect([await decided(BEFORE), await decided(SAVED), await decided(TODAY)]).toEqual([EARLY, AHEAD, FINE]);
});
test("an account with a first bill from the saved day can still be changed, and its deadline stays", async () => {
  const { p, a } = await start(SAVED), go = going(p, a.id), was = await read(p, a.id), fix = (firstBill: string, note: string) => go({ do: "fix", patient: "Jordan Sample", born: "1980-03-09", balanceCents: 234_000, firstBill, insured: null, note });
  await move(p, "America/Chicago");
  const NEW = [400, "The first bill can't be in the future."];
  expect([await fix("2027-01-16", "x"), await fix(SAVED, "Called back")]).toEqual([NEW, FINE]);
  expect(await read(p, a.id)).toMatchObject({ note: "Called back", first_bill: SAVED, applyBy: was.applyBy });
  // Once the day is changed, a day to come is refused again.
  expect([await fix(TODAY, "x"), await fix(SAVED, "x")]).toEqual([FINE, NEW]);
});

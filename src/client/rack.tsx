"use client";
import { useState } from "react";
import { check, gate } from "@/engine/check";
import { RACK } from "@/engine/desk";
import { dollars, many, money } from "@/product/words";
const DAY = 86_400_000, NOW = "2026-07-01";
/** Three bills on the desk. The sliders run the real check against three made-up policies, and a tag hangs on each bill that should wait. */
export function Rack() {
  const [people, setPeople] = useState(4), [income, setIncome] = useState(90_000), [days, setDays] = useState(100);
  const bill = new Date(Date.parse(NOW) - days * DAY).toISOString().slice(0, 10);
  const rows = RACK.map((h) => ({ ...h, c: check(h.policy, { people, income, insured: false }, h.balance), g: gate(bill, h.policy, true, NOW) }));
  return (
    <div className="try">
      <ul className="rack" aria-label="Three made-up bills" aria-live="polite">{rows.map(({ name, balance, c, g }) => {
        const ask = g.gate === "ask", off = c.band?.off;
        return <li key={name} data-ask={ask || undefined}><span className="flap" aria-hidden="true" />
          <div className="pane"><p className="from">{name}</p><p className="owes"><s data-on={(ask && !!off) || undefined}>{money(balance)}</s>{ask && !!off && <b>{money(c.left)}</b>}</p><p className="lists">{off ? `Policy lists ${off === 100 ? "free care" : `${off}% off`} up to ${dollars(off === 100 ? c.freeTo! : c.listedTo!)}` : `Top line is ${dollars(c.listedTo!)}. Ask about large bills or lost work.`}</p></div>
          <p className="tag"><b>{ask ? "Ask first" : "Days ran out"}</b><span>{ask ? `Apply by ${new Date(`${g.applyBy}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}` : "Check the hospital's notice"}</span></p></li>;
      })}</ul>
      <div className="knobs"><p><label htmlFor="k-people">People at home <output>{people}</output></label><input id="k-people" type="range" min={1} max={8} value={people} aria-valuetext={many(people, "person", "people")} onChange={(e) => setPeople(+e.target.value)} /></p>
        <p><label htmlFor="k-income">Income a year <output>{dollars(income)}</output></label><input id="k-income" type="range" min={0} max={160_000} step={1000} value={income} aria-valuetext={dollars(income)} onChange={(e) => setIncome(+e.target.value)} /></p>
        <p><label htmlFor="k-days">Days since the first bill <output>{days}</output></label><input id="k-days" type="range" min={0} max={400} step={5} value={days} aria-valuetext={`${days} days`} onChange={(e) => setDays(+e.target.value)} /></p><p className="quiet">Made-up hospitals and bills. The green sum is what is left if the hospital agrees.</p></div>
    </div>
  );
}

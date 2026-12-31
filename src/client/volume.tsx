"use client";
import { useState } from "react";
import { many } from "@/product/words";
const STOPS = [100, 250, 500, 1000, 2000, 3500, 5000, 8000, 12_000, 18_000, 25_000, 40_000];
export function Volume({ plans }: { plans: { id: string; name: string; monthly: number; accounts: number; people: number }[] }) {
  const [at, setAt] = useState(2), n = STOPS[at]!, fit = plans.find((p) => p.accounts >= n);
  return <><p className="volume"><label htmlFor="vol">Hospital accounts placed with you each month <output>{n.toLocaleString("en-US")}{at === STOPS.length - 1 && " or more"}</output></label><input id="vol" type="range" min={0} max={STOPS.length - 1} value={at} aria-valuetext={many(n, "account")} onChange={(e) => setAt(+e.target.value)} /></p>
    <ul className="trays">{plans.map((p, i) => <li key={p.id} data-fit={p === fit || undefined}><span className="stack" aria-hidden="true">{Array.from({ length: [2, 5, 10][i]! }, (_, k) => <i key={k} />)}</span><h2>{p.name}</h2><p className="price">${p.monthly.toLocaleString("en-US")}<small> a month</small></p><ul><li>Up to {p.accounts.toLocaleString("en-US")} new accounts a month</li><li>{p.people} people</li></ul><p className="fit">{p === fit ? `Fits you. ${cost(p.monthly / n)} an account` : ""}</p></li>)}</ul>
    {!fit && <p role="status"><b>That is more than our largest plan.</b> <a href="/contact">Write to us</a> with your monthly volume.</p>}</>;
}
const cost = (d: number) => (d >= 1 ? `$${d.toFixed(2)}` : `${(d * 100).toFixed(d < 0.1 ? 1 : 0)} cents`);

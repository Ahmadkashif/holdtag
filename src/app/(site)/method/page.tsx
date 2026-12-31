import type { Metadata } from "next";
import { federal } from "@/engine/check";
import { line, poverty } from "@/engine/data/poverty";
import { tests } from "@/product/results";
import { dollars, niceDate } from "@/product/words";
export const metadata: Metadata = { title: "Rules and tests", description: "The poverty guidelines and federal rule behind Holdtag, and how often its policy reader is right." };
const P = [1, 2, 3, 4, 5, 6, 7, 8];
export default function Page() {
  const { ours, simple, policies } = tests.free;
  return <div className="ruled"><h1>Rules and tests</h1><p className="lead">Two official sources, one sum, and a reader that is often wrong enough to need a person.</p>
    <h2>The sum</h2><p>We turn what the patient told us into a year&apos;s income, divide it by the federal poverty guideline for the household, and find that share on the lines the hospital&apos;s policy lists. Shares are rounded up when shown, and never rounded when compared.</p>
    <div className="wide" tabIndex={0} role="region" aria-label="Poverty guidelines"><table><caption><span>{poverty.year} poverty guidelines, a year&apos;s income by household size. In force from {niceDate(poverty.from)}. <a href={poverty.link}>Read them at govinfo.gov</a></span></caption><thead><tr><th scope="col">Where</th>{P.map((n) => <th scope="col" key={n}>{n}</th>)}</tr></thead><tbody>{([["states", "48 states and DC"], ["AK", "Alaska"], ["HI", "Hawaii"]] as const).map(([k, n]) => <tr key={k}><th scope="row">{n}</th>{P.map((x) => <td key={x}>{dollars(line(x, k))}</td>)}</tr>)}</tbody></table></div>
    <h2>The dates</h2><p>For non-profit hospitals, <a href={federal.link}>{federal.cite}</a> sets two. Selling the debt, credit reporting, refusing care over an old bill and going to court must wait at least {federal.hold} days from the first bill after discharge. The hospital must take an application for at least {federal.apply} days from that bill, or for 30 days after its written notice of those steps, whichever is later. While an application is open, those steps stop. We count the {federal.apply} days, or longer if the policy gives longer. We don&apos;t track the 30-day notice, so check it before you treat a time as over. We read the rule on {niceDate(federal.read)}.</p><p>For-profit and government hospitals can follow other rules. For those we use only the days that the policy gives.</p>
    <h2>The policy reader</h2><p>It is a set of written rules, not a language model, and it runs on our own server. We tested it on policies that hospitals publish on their websites. We wrote the right answers ourselves by reading each policy, froze the reader, and scored each round once. After a round we improved it, so the last round is the one that describes what we ship. It is also the smallest.</p>
    <div className="wide" tabIndex={0} role="region" aria-label="Reader results"><table><caption><span>{policies} policies the reader had not seen</span></caption><thead><tr><th scope="col">What we checked</th>{tests.rounds.map((r) => <th scope="col" key={r.name}>{r.name}</th>)}</tr></thead><tbody>
      <tr><th scope="row">Policies</th>{tests.rounds.map((r) => <td key={r.name}>{r.policies}</td>)}</tr>
      <tr><th scope="row">Limit for free care right</th>{tests.rounds.map((r) => <td key={r.name}>{r.right} ({r.wrong} wrong, the rest blank)</td>)}</tr>
      <tr><th scope="row">The simple way right</th>{tests.rounds.map((r) => <td key={r.name}>{r.simple[0]} ({r.simple[1]} wrong)</td>)}</tr>
      <tr><th scope="row">Every line right</th>{tests.rounds.map((r) => <td key={r.name}>{r.table}</td>)}</tr>
      <tr><th scope="row">Single lines found</th>{tests.rounds.map((r) => <td key={r.name}>{r.lines[0]} of {r.lines[1]}, {r.extra} that weren&apos;t there</td>)}</tr>
      <tr><th scope="row">Days to apply right</th>{tests.rounds.map((r) => <td key={r.name}>{r.days}</td>)}</tr></tbody></table></div>
    <p>Together: {ours.right} of {policies} right and {ours.wrong} wrong, against {simple.right} right and {simple.wrong} wrong for the simple way, which takes the first percentage written before &ldquo;poverty level&rdquo;.</p><p>One mistake to look for: some policies list what the patient <b>pays</b>, not what is taken off. The reader has mixed these up. That is why you tick a box to say you checked before the lines are used.</p>
    <h2>What we never say</h2><p>We never tell a patient that they won&apos;t get help. If their answers are above every line, we show the highest income the policy lists and say what to ask: help for large medical bills, for a change in income, and paying over time. Hospitals look at savings, residence and other things we don&apos;t ask about.</p></div>;
}

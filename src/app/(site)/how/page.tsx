import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import { Start } from "@/client/start";
import account from "@/shots/account.png";
import desk from "@/shots/desk.png";
import patient from "@/shots/patient.png";
import policy from "@/shots/policy.png";
import report from "@/shots/report.png";
export const metadata: Metadata = { title: "How it works", description: "One hospital account, from the placement file to the report that shows it was checked." };
const steps: { d: string; w: string; t: string; p: string; i: StaticImageData; a: string; tall?: boolean }[] = [
  { d: "1", w: "Day", t: "Add the hospital's policy", p: "Drop in the PDF from its website. We point at each income line and quote the sentence it came from. We also list what those lines leave out. One of your people checks it all and approves the lines. You do this once for each hospital.", i: policy, a: "A hospital's page: each income line beside the sentence it was read from" },
  { d: "1", w: "Same day", t: "Add the placement file", p: "Any CSV with a header row. We guess the columns and you correct them. Accounts go into piles by what has to happen next, soonest date first.", i: desk, a: "The accounts sorted into piles" },
  { d: "2", w: "Day", t: "Ask before you collect", p: "Make links for the whole pile, send them your usual way and record the day, or ask the three questions on a call. The page asks for a date of birth first and says nothing about a bill until it matches.", i: patient, a: "The patient's page on a phone", tall: true },
  { d: "5", w: "Day", t: "Hold the ones who apply", p: "An application puts a hold on the account that same minute. Download the signed application, or the hospital's own form filled in, and send it. The hold list, with everyone who must not be chased today, goes back into your collection system as a CSV.", i: account, a: "One account on hold, with its application ready to send" },
  { d: "35", w: "Day", t: "Write down what the hospital decided", p: "Free, lowered, not approved or taken back. If it asks for more papers, or the patient asks it to look again, the hold stays on. The balance follows, the patient's page follows, and the record stays. When the hospital asks how you treat its patients, send the report.", i: report, a: "The report for a hospital, with counts and no names" },
];
export default function Page() {
  return <div><h1>One account, from placement to proof</h1><p className="lead">The days are an example. Each hospital decides at its own pace.</p><ol className="route">{steps.map((s, n) => <li key={s.t}><p className="mark"><span>{s.w}</span><b>{s.d}</b></p><div><h2>{s.t}</h2><p>{s.p}</p></div><Image src={s.i} alt={s.a} className={s.tall ? "tall" : undefined} sizes={s.tall ? "17rem" : "(max-width: 56rem) 92vw, 45rem"} priority={!n} /></li>)}</ol>
    <section className="nots"><h2>What it doesn&apos;t do</h2><ul><li>Decide who gets help. Only the hospital can.</li><li>Send texts, emails or letters. You send the links from the system you already use.</li><li>Write your legal notices, or check them against debt collection law.</li><li>Look up credit files or guess at income.</li><li>Tell you your state&apos;s own rules. Some states ask for more than the federal rule, so check them.</li><li>Connect to your collection system. It works by CSV, in and out.</li></ul></section>
    <p className="go" style={{ marginTop: "2rem" }}><Start>Open the sample desk</Start></p></div>;
}

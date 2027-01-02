import Image from "next/image";
import Link from "next/link";
import { Rack } from "@/client/rack";
import { Start } from "@/client/start";
import { federal } from "@/engine/check";
import { tests } from "@/product/results";
import desk from "@/shots/desk.png";
import patient from "@/shots/patient.png";
const Boxes = ({ right, blank, wrong }: { right: number; blank: number; wrong: number }) => <span className="boxes" aria-hidden="true">{[...Array(right).fill("right"), ...Array(blank).fill("blank"), ...Array(wrong).fill("wrong")].map((k: string, i) => <i key={i} data-k={k} />)}</span>;
export default function Page() {
  const { ours, simple, policies } = tests.free;
  return (
    <>
      <section className="hero"><div className="say"><h1>Some of these patients may not owe the bill</h1><p>Holdtag checks every hospital account you are sent against that hospital&apos;s own help policy. You ask first, hold the ones who apply, and can show the hospital that you did.</p><p className="go"><Link className="button" href="/sign-up">Check your first file free</Link><Start className="button second">Open the sample desk</Start></p></div><Rack /></section>
      <section className="sorted"><div><h2>A placement file goes in. It comes out sorted into piles.</h2><p>Who to ask today and by when. Who has applied and must not be chased. Which hospital still owes you a policy. Each account has a next step until it is closed.</p></div><Image src={desk} alt="The sample desk: piles of accounts on the left, and patients to ask first with the last day each can apply" sizes="(max-width: 80rem) 94vw, 78rem" /></section>
      <section className="ruler"><h2>The hospital&apos;s clock is still running when the file reaches you</h2><ol><li><b>Day 0</b>The first bill after the patient leaves a non-profit hospital.</li><li><b>Day {federal.hold}</b>Credit reporting, a lawsuit, a lien or garnishing wages can't start before this day, and not until 30 days after the hospital's written notice of those steps.</li><li><b>Day {federal.apply}</b>The hospital must take an application at least until here, or until the deadline in its written notice if that is later. While one is open, those steps stop.</li></ol><p>That is the federal rule for non-profit hospitals, and it reaches the agencies they use. <a href={federal.link}>{federal.cite}</a>. A policy can give longer, and Holdtag uses the longer one.</p></section>
      <section className="ask3"><div><h2>Three questions, on the patient&apos;s own phone</h2><ol><li>How many people live with you?</li><li>What comes in before tax?</li><li>Do you have insurance?</li></ol><p>The patient sees what the hospital&apos;s policy says for a family like theirs, and can apply from the same page. If the answers are above every line, the page says so, and says what else to ask the hospital. It never says that someone won&apos;t get help, because that is the hospital&apos;s decision.</p><p>Your team can ask the same three on a call.</p></div><Image src={patient} alt="The patient's page on a phone: the bill, what the hospital's policy says, and the form to apply" sizes="21rem" /></section>
      <section className="proof"><div><h2>It reads the policy. You check it.</h2><p>Hospitals write their income limits in every way there is. Our reader finds the lines in the PDF and shows the sentence and page for each. Then it lists what it left out, such as a picture or a rule about savings. Nobody is asked anything until one of your people approves them.</p><p><Link href="/method">See the whole test</Link></p></div>
        <div className="tally"><dl><div><dt>Our reader</dt><dd><Boxes {...ours} />{ours.right} right, {ours.blank} left blank, {ours.wrong} wrong</dd></div><div><dt>Taking the first percentage before &ldquo;poverty level&rdquo;</dt><dd><Boxes {...simple} />{simple.right} right, {simple.blank} left blank, {simple.wrong} wrong</dd></div></dl><p className="quiet">The income limit for free care, on {policies} real hospital policies our reader had not seen. We improved it between three rounds of testing, and once more after them.</p></div></section>
      <section className="last"><div><h2>Try it on last month&apos;s file</h2><p>14 days and 200 accounts, no card. Then $149 a month for up to 500 new accounts.</p><p className="go"><Link className="button" href="/sign-up">Check your first file free</Link><Link href="/pricing">See prices</Link></p></div></section>
    </>
  );
}

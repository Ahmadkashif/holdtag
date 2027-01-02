import { cookies } from "next/headers";
import { ApplyForm, AskForm, BornForm } from "@/client/account-actions";
import { Do } from "@/client/account-forms";
import { quiet } from "@/client/quiet";
import { behind, hasPass, passName } from "@/product/patient";
import { fresh, missingOf } from "@/product/accounts";
import { askWords, policyWords } from "@/product/papers";
import { OPEN, type PlacementRow } from "@/product/types";
import { money, niceDate } from "@/product/words";
import { pageShare } from "@/server/page";
export const metadata = quiet("A message for you");
export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, visit = await pageShare<PlacementRow>("placement", token), { row: p } = visit, { hospital: h, agency, policy, answers } = behind(visit), open = OPEN.includes(p.state), a = open ? fresh(p, h) : answers, need = p.state === "missing" ? missingOf(p) : null, to = { path: `/api/shared/${token}`, method: "POST" };
  if (p.state === "wrong") return <main className="patient"><h1>Thank you</h1><p>We have noted that this message reached the wrong person. You can close this page.</p></main>;
  if (!hasPass(p, token, (await cookies()).get(passName(token))?.value)) return (
    <main className="patient"><h1>A message for you from {agency?.sender ?? visit.workspaceName}</h1><p>It is private. Give your date of birth to open it.</p><BornForm token={token} /><p className="aside">Not expecting this? <Do path={to.path} body={{ do: "wrong" }} confirm="Tell them it reached the wrong person?">This isn&apos;t for me</Do></p></main>
  );
  const call = [agency?.phone, agency?.email].filter(Boolean).join(" or "), office = [h.phone, h.email].filter(Boolean).join(" or ");
  return (
    <main className="patient"><h1>{open ? "You may be able to get help with this bill" : p.state === "answered" ? "Your application has started" : need ? "The hospital needs more papers" : p.state === "sent" ? "The hospital has your application" : "The hospital has answered"}</h1>
      <div className="letter"><div className="pane"><p>{h.name}</p><p className="owes"><b>{money(p.owed_cents ?? p.balance_cents)}</b></p><p>Account {p.ref}</p></div></div>
      {open && !policy && <p>This page is being updated. Please call {call}.</p>}
      {open && policy && !a && <><p>{h.name} has a program that can lower a bill or take it off. It looks at how many people you live with and what comes in. Answer three questions to see what its policy says.</p><AskForm self to={to} body={{ do: "say" }} button="See what the policy says" insured={p.insured === null ? null : !!p.insured} /></>}
      {open && policy && a && <><p className="says">{policyWords(a)}</p>{askWords(a) && <p>{askWords(a)}</p>}<h2>You can apply now</h2><p>The hospital decides, not {agency?.full_name}. Once you apply, this account goes on hold until it does.{h.papers && ` You will need: ${h.papers}`}</p><ApplyForm to={to} />{office && <p>You can also ask the hospital yourself: {office}. Ask what help it has for your income, for large medical bills, and for paying over time.</p>}<details><summary>Change my answers</summary><AskForm self to={to} body={{ do: "say" }} button="Save my new answers" insured={a.family.insured} /></details>{p.state !== "declined" ? <Do path={to.path} body={{ do: "no" }} confirm="Tell them you don't want to apply? You can still change your mind.">I don&apos;t want to apply</Do> : <p>You said that you don&apos;t want to apply. You can still change your mind here.</p>}</>}
      {need && <><p className="says">{need.papers}</p><p>Send this to the hospital by {niceDate(need.until)}. {h.address} This account stays on hold until then. Once the hospital has everything, it will decide and write to you.</p><p><a className="button" href={`/api/shared/${token}/papers`} download>Download my copy</a></p>{office && <p>Questions about the papers: {office}</p>}</>}
      {["answered", "sent"].includes(p.state) && <><p>{p.state === "answered" ? "We are sending it to the hospital. " : `It was sent on ${niceDate(p.sent_on!)}. `}This account has been on hold since {niceDate(p.held_on!)}. The hospital will write to you.</p>{h.papers && <p><b>Papers to send to the hospital:</b> {h.papers} {h.address}</p>}<p><a className="button" href={`/api/shared/${token}/papers`} download>Download my copy</a></p>{office && <p>Questions about the program: {office}</p>}</>}
      {["free", "part", "no", "lapsed", "withdrawn"].includes(p.state) && <><p>{p.state === "free" ? "It took the whole bill off. You owe nothing on this account." : p.state === "part" ? `It took part of the bill off. ${money(p.owed_cents!)} is still owed.` : p.state === "no" ? "It did not approve this application. Its letter says why. You can ask it to look again, and ask about paying over time." : p.state === "lapsed" ? "It did not get the papers it asked for in time. Ask it if you can still send them." : "The application was taken back."}</p>{office && <p>Ask the hospital: {office}</p>}</>}
      <footer><p>{agency?.wording}</p><p>{[agency?.full_name, agency?.address, call].filter(Boolean).join(", ")}</p></footer>
    </main>
  );
}

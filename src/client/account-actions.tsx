"use client";
import { useState } from "react";
import { DECIDED, PAY, SENT } from "@/product/choices";
import { Field, Form } from "./form";
import { send } from "./send";
const reload = () => window.location.reload();
const cents = (s: string) => Math.round(+s.replace(/[$,\s]/g, "") * 100);
const dollarsIn = (s: string) => { const n = +s.replace(/[$,\s]/g, ""); if (!s.trim() || !Number.isFinite(n)) throw new Error("Give the income as a number, such as 3400. Use 0 for none."); return n; };

/** Three questions. The same form for the patient and for a person on the phone. */
export function AskForm({ to, button, body = {}, insured, self }: { to: { path: string; method: string }; self?: boolean; button: string; body?: object; insured?: boolean | null }) {
  return <Form button={button} className="ask" action={async (v) => { await send(to.path, { ...body, people: +v.people!, paid: dollarsIn(v.paid!), pay: v.pay, insured: v.insured === "yes" }, to.method); reload(); }}>
    <Field label="How many people live in the household?" name="people" type="number" min={1} max={30} inputMode="numeric" hint={`Count ${self ? "yourself" : "the patient"}, a husband, wife or partner, and children who depend on ${self ? "you" : "them"}.`} />
    <div className="money"><Field label="How much comes in before tax?" name="paid" inputMode="decimal" hint="Everyone's pay and benefits together. Type 0 if nothing comes in." /><p data-part="field"><label htmlFor="pay">How often?</label><select id="pay" name="pay" defaultValue="month">{Object.entries(PAY).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select></p></div>
    <fieldset className="pick"><legend>{self ? "Do you have health insurance?" : "Does the patient have health insurance?"}</legend><label><input type="radio" name="insured" value="yes" required defaultChecked={insured === true} /> Yes</label><label><input type="radio" name="insured" value="no" defaultChecked={insured === false} /> No</label></fieldset></Form>;
}
export function ApplyForm({ to, byPhone, body = {} }: { to: { path: string; method: string }; byPhone?: boolean; body?: object }) {
  return <Form button={byPhone ? "Start the application and hold the account" : "Apply for help"} action={async (v) => { await send(to.path, { ...body, do: "apply", phone: v.phone, address: v.address, signed: byPhone ? "By phone" : v.signed }, to.method); reload(); }}>
    <Field label="Phone" name="phone" type="tel" autoComplete="tel" required={false} maxLength={40} /><Field label="Mailing address" name="address" autoComplete="street-address" maxLength={300} hint="The hospital writes to this address with its decision." />
    {!byPhone && <Field label="Type your name to sign" name="signed" autoComplete="name" maxLength={120} hint="Signing says that what you told us is true as far as you know." />}</Form>;
}
const patch = (id: string, body: object) => send(`/api/accounts/${id}`, body, "PATCH");
export function SentForm({ id, today }: { id: string; today: string }) {
  return <Form button="Mark as sent" action={async (v) => { await patch(id, { do: "sent", on: v.on, how: v.how }); reload(); }}><div className="two"><Field label="Day it was sent" name="on" type="date" defaultValue={today} max={today} /><p data-part="field"><label htmlFor="how">How</label><select id="how" name="how">{Object.entries(SENT).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p></div></Form>;
}
/** Making a link asks nobody. This records the day it went out. */
export function AskedForm({ id, today, button = "I sent this link" }: { id: string; today: string; button?: string }) {
  return <Form button={button} action={async (v) => { await patch(id, { do: "asked", on: v.on }); reload(); }}><Field label="Day you sent it" name="on" type="date" defaultValue={today} max={today} /></Form>;
}
/** An application that isn't complete stays on hold until the day the hospital gave. */
export function MissingForm({ id, today }: { id: string; today: string }) {
  return <Form button="Record what is missing" action={async (v) => { await patch(id, { do: "missing", on: v.asked, papers: v.papers, until: v.until }); reload(); }}>
    <p data-part="field"><label htmlFor="m-papers">What the hospital still needs</label><textarea id="m-papers" name="papers" rows={2} required maxLength={1000} aria-describedby="m-hint" /><small id="m-hint">The patient sees this on their page.</small></p>
    <div className="two"><Field label="Day the hospital asked" name="asked" type="date" defaultValue={today} max={today} /><Field label="Last day it gave" name="until" type="date" min={today} /></div></Form>;
}
export function AppealForm({ id, today }: { id: string; today: string }) {
  return <Form button="Record that it was sent again" action={async (v) => { await patch(id, { do: "appeal", on: v.again, how: v.how }); reload(); }}><div className="two"><Field label="Day it was sent again" name="again" type="date" defaultValue={today} max={today} /><p data-part="field"><label htmlFor="a-how">How</label><select id="a-how" name="how">{Object.entries(SENT).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p></div></Form>;
}
export function DecidedForm({ id, today }: { id: string; today: string }) {
  const [what, setWhat] = useState("free");
  return <Form button="Record the decision" action={async (v) => { await patch(id, { do: "decided", on: v.on, what, owedCents: what === "part" ? cents(v.owed!) : null }); reload(); }}>
    <fieldset className="pick"><legend>What did the hospital decide?</legend>{Object.entries(DECIDED).map(([k, n]) => <label key={k}><input type="radio" name="what" value={k} checked={what === k} onChange={() => setWhat(k)} /> {n}</label>)}</fieldset>
    <div className="two"><Field label="Day of the decision" name="on" type="date" defaultValue={today} max={today} />{what === "part" && <Field label="Still owed, in dollars" name="owed" inputMode="decimal" />}</div></Form>;
}
export function FixForm({ now }: { now: { id: string; patient: string; born: string; balance_cents: number; first_bill: string | null; insured: number | null; notice_until: string | null; note: string } }) {
  return <Form button="Save changes" action={async (v) => { await patch(now.id, { do: "fix", patient: v.patient, born: v.born, balanceCents: cents(v.balance!), firstBill: v.bill || null, insured: v.insured === "" ? null : v.insured === "yes", note: v.note, notice: v.notice || null }); reload(); }}>
    <div className="two"><Field label="Patient's name" name="patient" defaultValue={now.patient} maxLength={120} /><Field label="Date of birth" name="born" type="date" defaultValue={now.born} /><Field label="Balance, in dollars" name="balance" inputMode="decimal" defaultValue={(now.balance_cents / 100).toFixed(2)} /><Field label="Date of the first bill" name="bill" type="date" defaultValue={now.first_bill ?? ""} required={false} hint="The first bill after the patient left the hospital." /><Field label="Deadline in the hospital's written notice" name="notice" type="date" defaultValue={now.notice_until ?? ""} required={false} hint="If the notice gives a day to apply by. It counts when it is later than the listed days." />
      <p data-part="field"><label htmlFor="f-ins">Has insurance</label><select id="f-ins" name="insured" defaultValue={now.insured === null ? "" : now.insured ? "yes" : "no"}><option value="">Not known</option><option value="yes">Yes</option><option value="no">No</option></select></p></div>
    <p data-part="field"><label htmlFor="f-note">Note for your team</label><textarea id="f-note" name="note" rows={2} maxLength={1000} defaultValue={now.note} /></p></Form>;
}

/** The first page a link opens. It says nothing about a hospital or a bill. */
export function BornForm({ token }: { token: string }) {
  return <Form button="Continue" action={async (v) => { const [y, m, d] = [v.year!, v.month!, v.day!].map((s) => s.trim()); await send(`/api/shared/${token}`, { do: "open", born: `${y!.padStart(4, "0")}-${m!.padStart(2, "0")}-${d!.padStart(2, "0")}` }); reload(); }}>
    <fieldset className="born"><legend>Your date of birth</legend><Field label="Month" name="month" inputMode="numeric" pattern="\d{1,2}" maxLength={2} autoComplete="bday-month" placeholder="3" /><Field label="Day" name="day" inputMode="numeric" pattern="\d{1,2}" maxLength={2} autoComplete="bday-day" placeholder="9" /><Field label="Year" name="year" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="bday-year" placeholder="1980" /></fieldset></Form>;
}

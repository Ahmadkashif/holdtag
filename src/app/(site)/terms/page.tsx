// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms", description: "The agreement for using Holdtag, in plain words." };
export default function Page() {
  return <div className="ruled"><h1>Terms</h1><p className="lead">By using Holdtag you agree to these terms.</p>
    <h2>What it is</h2><p>A tool that sets a patient&apos;s answers beside a hospital&apos;s own policy and keeps track of the application. It isn&apos;t legal advice. The hospital decides who gets help, and the law comes first.</p>
    <h2>What you do</h2><p>Check each policy before you approve it. Supply your own legal notices, and follow the debt collection, privacy and calling rules that apply to you. Keep collection steps on hold while an application is open. Only add accounts you have been given to work.</p>
    <h2>Real patients</h2><p>Don&apos;t add real patients to our hosted service until a business associate agreement between us is signed.</p>
    <h2>Your data</h2><p>It stays yours. You let us store it and show it to the people you choose.</p>
    <h2>Paying</h2><p>Plans are paid a month ahead and renew until you cancel. Cancel at any time and keep the plan until the month ends. We tell you before a price changes.</p>
    <h2>Ending</h2><p>You can delete your account at any time. We may close an account that breaks the law or harms patients, and will give you time to take your data out where we can.</p>
    <h2>Limits</h2><p>We work to keep the rules correct and the service running, but can&apos;t promise it will never be wrong or unavailable. Where the law allows, our responsibility is limited to what you paid us in the past year.</p></div>;
}

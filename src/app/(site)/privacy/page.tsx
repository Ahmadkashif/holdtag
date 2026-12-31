// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy", description: "What Holdtag keeps about agencies and patients, who can see it, and how it is deleted." };
export default function Page() {
  return <div className="ruled"><h1>Privacy</h1><p className="lead">Patients&apos; details are here for one job: to find out whether a hospital can help with the bill. We don&apos;t sell them, show ads or use trackers.</p>
    <h2>Before you add real patients</h2><p>Hospital accounts are health information under a federal law called HIPAA. An agency that uses our hosted service with real patients needs a signed business associate agreement with us first. <Link href="/contact">Write to us</Link> to ask for one. Until it is signed, use the sample data or made-up accounts.</p>
    <h2>What we keep</h2><ul><li>Your name, email address and a scrambled form of your password</li><li>Hospitals, their policies and forms</li><li>Accounts: patient&apos;s name, date of birth, account number, balance and dates</li><li>What patients say: household size, income, insurance, phone and mailing address</li><li>A history of who did what. Incomes are left out of it</li><li>The network address and browser type of each sign-in</li><li>Messages sent from our contact page</li></ul>
    <h2>Who can see it</h2><p>People in your workspace. A patient with a link sees only their own account, after giving their date of birth. The report for a hospital has no names or incomes. Stripe handles cards, and we never see the number. The companies that host our servers and send our email handle data for us.</p>
    <h2>If you are a patient</h2><p>The agency that sent your link decides what is kept and for how long. Ask it first, or the hospital. You can also <Link href="/contact">write to us</Link>.</p>
    <h2>Taking it out or deleting it</h2><p>Download everything from Settings at any time. Deleting a placement file, a workspace or your account deletes its data from our live system straight away. Backups are overwritten later. Sample desks are deleted after 24 hours.</p>
    <h2>Cookies</h2><p>One that keeps you signed in, and one that remembers for an hour that a patient gave the right date of birth.</p></div>;
}

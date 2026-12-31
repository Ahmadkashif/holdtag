import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Volume } from "@/client/volume";
export const metadata: Metadata = { title: "Pricing", description: "From $149 a month for 500 new hospital accounts. 14 days and 200 accounts free, no card." };
export default function Page() {
  return <div className="pricing"><h1>Priced by the accounts you are sent</h1><Volume plans={product.plans.map((p) => ({ id: p.id, name: p.name, monthly: p.monthly, accounts: p.limits.accounts!, people: p.limits.members }))} />
    <dl className="asks"><dt>What is in every plan?</dt><dd>Everything: policy reading, patient links, phone questions, applications, hospital reports, history and exports. Plans differ in size only.</dd><dt>What counts as an account?</dt><dd>One line of a placement file, once, on the day you add it. Accounts from earlier months stay open at no charge.</dd><dt>What is free?</dt><dd>14 days, 200 accounts and five people. No card.</dd><dt>And after that?</dt><dd>You can still read and download everything. Choose a plan to add or change accounts.</dd><dt>Do you take a share of what we collect?</dt><dd>No. We are paid the same whether a patient pays, gets help or owes nothing.</dd><dt>Can we stop?</dt><dd>Any month. The plan runs to the end of the month you paid for.</dd></dl>
    <p className="go"><Link className="button" href="/sign-up">Check your first file free</Link></p></div>;
}

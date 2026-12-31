import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Write to Holdtag about your account, a policy it reads badly, or a rule that looks wrong." };
export default function Page() { return <div className="contact"><div><h1>Write to us</h1><p>Please don&apos;t send patients&apos; names, birthdays or account numbers in this form.</p><h2>A policy we read badly</h2><p>Give the hospital&apos;s name and the page of its policy. We use it to improve the reader.</p><h2>Are you a patient?</h2><p>Write to the agency or hospital named on your letter. You can ask any hospital for its financial assistance policy, and it must be free to get.</p></div><ContactForm /></div>; }

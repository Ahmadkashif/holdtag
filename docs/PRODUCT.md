# Holdtag: what it is and how we know it works

Port 5201, tests 5301.

**Buyer.** The owner or compliance lead of an agency that collects hospital bills, with about 5 to 50 people.

**Their job today.** Hospitals send files of unpaid accounts. Some of those patients would get free or cheaper care under the hospital's own policy, and never applied. For non-profit hospitals a federal rule holds back lawsuits and credit reporting for 120 days, keeps applications open for at least 240, and stops those steps while an application is open. The policies are PDFs, each different. Agencies ask on the phone if they remember, and keep notes in the collection system. When a hospital asks what was done, somebody reads notes.

**Promise.** Every hospital account is asked about before it is chased, the ones who apply are held, and you can show it. We never promise that a patient will get help or that the law is met.

**The one group we serve better.** Existing tools screen patients at the hospital, often with credit data, before the bill goes out. We serve the agency that gets the account afterwards, and use what the patient says.

## The full journey
1. Open a filled sample with no account, or sign up.
2. Add the agency's own notice to patients.
3. Add a hospital and its policy PDF. The reader quotes each income line. A person checks and approves them.
4. Add a placement file. Fix the columns if needed. Accounts go into piles.
5. Make links for the pile, send them and record the day, or ask three questions by phone.
6. The patient gives a date of birth, answers, sees what the policy says, and applies.
7. The account goes on hold. Download the application, or the hospital's own form filled in, and send it.
8. Record how it was sent and what the hospital decided. Undo if wrong.
9. Download the hold list for the collection system and a report for the hospital.

## Acceptance criteria
1. A stranger opens a filled, marked sample from the home page in one click, and every pile but one has accounts in it.
2. For every household size, way of being paid, kind of cover and state on the forms, the sum matches the official poverty guideline and the approved policy.
3. Nobody is ever told that they won't get help. Above every line, the page gives the highest income listed and what to ask.
4. The reader finds the limit for free care more often than the simple way on policies it had not seen, and shows the sentence behind each line.
5. No policy is used until a person has approved it.
6. A placement file is sorted by what must happen next, repeated accounts are left out, and bad lines are listed with the reason.
7. Before the date of birth matches, a link shows nothing about a hospital, a bill or a name. Guessing is limited.
8. An application puts the account on hold at once, and only a decision, the patient, or papers that never came takes it off.
9. The application, the hospital's form, the hold list and the report can be downloaded. The report has no names or incomes.
10. No workspace can read or change another's data, files or links.
11. Plan limits hold, and without Stripe keys nothing pretends to take money.
12. Every page passes automated WCAG 2.1 AA checks and fits a screen 360 pixels wide.

## Not in version one
- Each state's own law. Some states ask for more than the federal rule. The site and help say to check.
- Sending texts or emails to patients. Consent and wording rules differ, and agencies already have systems for it.
- Guessing income from credit data.
- Reading scanned policies. The lines can be typed in.
- A direct connection to collection systems. It works by CSV.
- Savings and residence tests. The hospital's own form asks about them.

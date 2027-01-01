# Status of Holdtag, 2026-12-31

115 unit and API tests and 16 browser tests pass. The browser tests walk the full journey at laptop and phone size (360 pixels) on a production build. All of it also ran from a clean copy, where a backup was made and restored. The Docker image was built and started there too, and opened a sample. After that we only corrected a label on the market chart and wrote this file.

| # | Criterion | State | Proof |
|---|---|---|---|
| 1 | Filled, marked sample in one click | passed | `accounts.test.ts`, `journey.spec.ts` |
| 2 | Sums match the guideline and the policy for every choice | passed | `check.test.ts`. `accounts-flow.test.ts`, "every state" and "every way to be paid, every kind of cover, and households of 1 to 10". `journey.spec.ts`, "one family for each way of being paid" |
| 3 | Nobody is told that they won't get help | passed | `accounts-flow.test.ts`, "nobody is ever told no". `journey.spec.ts`, "never says no" |
| 4 | Reader beats the simple way on unseen policies | passed, narrowly | Limit for free care right on 17 of 27 policies, against 13. See the README for the caveats |
| 5 | No policy is used until a person approves it | passed | `accounts-flow.test.ts`, "a policy is read" |
| 6 | Placement file sorted, repeats left out, bad lines listed | passed | `placements.test.ts`. `accounts-flow.test.ts`, "a placement file" |
| 7 | A link shows nothing before the date of birth matches | passed | `accounts-flow.test.ts`, "shows nothing before the date of birth" and "stops guessing after six tries". `share.test.ts` |
| 8 | An application holds the account at once | passed | `accounts-flow.test.ts`, "every way to send, and every decision". `journey.spec.ts` |
| 9 | Application, hospital form, hold list and report | passed | `accounts-flow.test.ts`, "the papers" |
| 10 | Workspaces are kept apart | passed | `isolation.test.ts`, every address with an id and every method |
| 11 | Plan limits, no pretend payments | passed | `plans.test.ts` |
| 12 | WCAG 2.1 AA checks, 360 pixels | passed | axe on every page in `journey.spec.ts` |

## What the owner needs to do, most important first
1. **Don't put real patients in a hosted copy yet.** That needs a signed business associate agreement with each agency and with the host, encrypted disks and backups, and a health privacy lawyer. Holdtag stores patient details in its database without its own encryption.
2. **Have a debt collection lawyer read the patient pages** and the 120 and 240 day logic. We wrote both from the federal rule. No lawyer has seen them. Each agency also has to supply its own legal wording.
3. **Try the policy reader on the first agency's own hospitals.** It still misses or misreads about one policy in three, which is why a person must approve each one.
4. Have a lawyer review the privacy and terms pages. Both are drafts.
5. Set `CONTACT_EMAIL` and the mail server. Until then, contact messages wait in the outbox (`npm run outbox`).
6. Add the Stripe keys, choose hosting and run a trademark search on the name.
7. Read the new poverty guidelines each January and add them as a new dated table.

## Website
Lighthouse on the production build, on this computer. Phone setting: home 90, how it works 96, pricing 98, sign-up 94 for performance. Laptop setting: 100 on all four. Accessibility is 100 on all of them. The home page is about 223 KB before pictures. `npm audit` found no known problems.

## Changes to the shared base
- `tests/api/isolation.test.ts` used example notes. It now uses hospitals. Nothing else changed in it.

## Known limits
- State law is out of scope. Some states ask for more than the federal rule.
- The 30 days of written notice before collection steps isn't tracked. The agency has to keep that itself.
- Scanned policies without a text layer aren't read. The lines can be typed in.
- About two dozen hospital and state sites refused automated requests, so their policies aren't in the measurement.
- We wrote the answer keys for the measurement ourselves.
- Market figures come mostly from search summaries, and `docs/MARKET.md` says which.
- The name had a web search, not a trademark search.
- Stripe and email were tested with stand-ins, not real accounts.

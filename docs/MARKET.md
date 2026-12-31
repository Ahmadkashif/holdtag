# Who buys Holdtag, and what they might pay

Checked on 2026-12-31. "Search only" means we saw a search summary and didn't open the page. Check those before quoting one.

## Who buys, and how many

| Fact | Source | How checked |
|---|---|---|
| 2,500 to 3,000 debt collection firms in the US, down from about 4,500 in 2012. The industry takes in about $15.1 billion | [CFPB notice, 90 FR, 8 August 2025](https://www.govinfo.gov/content/pkg/FR-2025-08-08/html/2025-15091.htm) | Opened |
| More than half of the collection entries on credit reports in 2021 were for medical bills | CFPB, 2022 | Search only |
| Agencies are reporting fewer medical bills to credit bureaus | CFPB, February 2023 | Search only |
| Six states will require hospitals to screen for help by July 2027: California, Delaware, Illinois, Maryland, North Carolina and Oregon | Tradeoffs, October 2026 | Search only, not confirmed at the states |

**Our estimate.** We found no count of agencies that work hospital accounts. If it is a quarter to a half of them, there are roughly 600 to 1,500 possible buyers. That is a small market: 100 customers would be about one agency in ten. It has to be sold person to person, and the price must carry that.

## What they can buy today

| Choice | Price | What it does | Checked |
|---|---|---|---|
| Notes in the collection system | $0 more | Staff ask if they remember. No link to the policy | Known |
| [Dollar For](https://dollarfor.org/how-we-help/) | Free to patients | A non-profit that helps patients apply | Search only |
| Experian Patient Financial Clearance | Not public | Screens at the hospital with credit data | Search only |
| Waystar, Optum | Not public | Hospital billing suites with screening | Search only |
| [pVerify](https://www.pverify.com/) | From $250 a month | Insurance checks, for scale | Search only |
| Rocket Receivables | $14.95 to $21.95 an account | What a creditor pays for collection, for scale | Search only |

We found no tool made for the agency's side.

**Where rivals are strong.** They sit inside the hospital's billing system, have years of data, and act before a bill is sent. The six state laws push more screening there, which may shrink what reaches agencies.

**Where we aim to be better.** Public prices. Works after placement. Uses the patient's own words, not a credit score. Quotes the policy. Gives the hospital a report.

## Price

![Estimate of buyers and money left at five prices](demand.svg)

These are **our estimates**. Nobody has paid yet. Each row starts with 100 agencies that try it on a real file.

| Price a month | Share who pay | Customers | Takings a month | Cost to serve | Left over | Support hours |
|---|---|---|---|---|---|---|
| $49 | 14% | 14 | $686 | $374 | $312 | 5.6 |
| $99 | 12% | 12 | $1,188 | $338 | $850 | 4.8 |
| **$149** | **10%** | **10** | **$1,490** | **$296** | **$1,194** | **4.0** |
| $249 | 6% | 6 | $1,494 | $195 | $1,299 | 2.4 |
| $399 | 3% | 3 | $1,197 | $111 | $1,086 | 1.2 |

**Demand.** The buyer compares this with staff time and with losing a hospital client. At 500 accounts, $149 is 30 cents an account, or about five hours of a collector's time a month. Under $100 people doubt it can be trusted with patients' details. Above about $250 a small agency needs a meeting to decide.

**Supply at each price.** Up to $100 there are only spreadsheets and notes. From $250 there are insurance checking tools that don't answer this question. Hospital suites are sold by quote.

**Cost to serve one small agency for a month:** about $25. That is $5 for hosting and backups and $20 for 24 minutes of support. Card fees of 2.9% and 30 cents come on top. Check Stripe's current fees.

**Chosen:** $149 a month for 500 new accounts, $490 for 5,000, and $1,490 for 25,000. $249 comes out about the same, inside the error of a guess. We took the lower one, because the first agencies are also the first references. Try $249 with new visitors after 20 have paid.

**Known weak point.** An agency earns by collecting, and this finds accounts that will earn nothing. The reason to buy is keeping the hospital as a client and staying out of trouble. If agencies don't pay, offer it to small hospitals that want their agencies to use it.

## First 100 customers
Nobody has been contacted. The owner sends these.

1. **Agencies that name hospitals as clients** on their own website, 10 to 50 people. Offer to go through one old placement file with made-up names, on a call.
2. **Small non-profit hospitals.** Ask which agencies they use and how those agencies show that patients were asked. One hospital can bring several agencies.
3. **State collectors' associations.** Offer a 15-minute talk on the 120 and 240 days, with the sample desk on screen.
4. **Compliance consultants and lawyers** who serve agencies. They hear the question first.
5. **The report itself.** Each hospital that gets one sees what it could ask its other agencies for.

**First message, to an agency owner:**

> Subject: Checking hospital accounts for financial help
>
> Hi [name],
>
> When [hospital] sends you accounts, some of those patients would get free care under its own policy and never applied. If they apply later, collection has to stop.
>
> I made a tool that checks each new file. It asks the patient three questions, sets the answers beside the hospital's policy, puts a hold on the ones who apply, and gives the hospital a report.
>
> Could I show you on a sample file? It takes 15 minutes, and no patient data is needed.
>
> [Owner's name]

## What the owner must supply
- A lawyer for health privacy and debt collection. A signed business associate agreement is needed before any real patient goes into a hosted copy.
- Hosting that signs such an agreement too, with encrypted disks and backups.
- A domain, and a trademark search on the name.
- A Stripe account with three monthly prices, and its keys.
- An email service and a contact address.
- One agency that will try it on a finished file and say where it slows them down.

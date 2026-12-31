# Holdtag

Holdtag is for agencies that collect hospital bills. It checks every account a hospital sends against that hospital's own financial help policy. It reads the policy PDF, sorts the placement file, asks the patient three questions, puts a hold on accounts whose patients apply, and gives the hospital a report that shows it was done.

It says what the policy lists. The hospital decides who gets help, and Holdtag never tells anyone that they won't. It isn't legal advice.

![The home page](docs/screenshots/home-laptop.png)

## Run it

You need Node 24 or newer.

```sh
npm ci
npm run dev        # http://127.0.0.1:5201
```

Choose "Open the sample desk" on the home page. It needs no account. The database and policy files go into `./data`.

Or with Docker:

```sh
docker compose up --build
```

| Command | What it does |
|---|---|
| `npm test` | Engine and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Builds, then walks the full journey in Chrome at laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run seed` | Makes a sample workspace with its own sign-in |
| `npm run outbox` | Shows emails that were not sent because no mail server is set |
| `npm run backup` | Copies the database and files to a new folder |

`GET /api/health` answers when the database can be used. Migrations run when the server starts.

## Settings

Copy `.env.example` to `.env`. Everything is optional on your own computer. In production you need `APP_URL` with https, `AUTH_SECRET`, `SMTP_URL`, `MAIL_FROM` and `CONTACT_EMAIL`. Payments switch on only when all five Stripe settings are there. Without them people get the free trial and nothing pretends to take money.

## Backup and restore

`npm run backup` is safe while the app runs. To restore, stop the app, move the current `DATA_DIR` aside, put the backup folder in its place, and start the app. Keep `AUTH_SECRET` the same, or everyone has to sign in again.

**Before you add real patients.** Hospital accounts are health information. Hosting this for others needs signed business associate agreements under HIPAA, encrypted disks and backups, and a legal review. Holdtag stores patients' details in a SQLite file without encrypting them itself.

## How it works

- `src/engine/` has no framework code. `read.ts` finds income limits in a policy, `check.ts` sets a family beside them and counts the dates, `placements.ts` reads the file of accounts, and `data/poverty.ts` holds the 2026 poverty guidelines with their link.
- `src/product/` stores hospitals, accounts and answers, fills in the forms and writes the reports.
- `src/server/` is the account and workspace code.
- A patient's link shows nothing about a bill until the date of birth matches. After six wrong tries it waits an hour.
- Each answer is kept with the policy it was checked against, so a later change of policy doesn't rewrite it.

## Measured against the simple way

The simple way is to take the first percentage written before "poverty level" as the limit for free care. We compared both on 27 financial help policies that hospitals publish as PDFs. We wrote the right answers by reading each policy.

| Limit for free care | Right | Left blank | Wrong |
|---|---|---|---|
| Holdtag's reader | 17 of 27 | 6 | 4 |
| The simple way | 13 of 27 | 3 | 11 |

| Round | Policies | Limit for free care | Every line right | Single lines found | Days to apply |
|---|---|---|---|---|---|
| First | 13 | 8 right, 2 wrong | 7 | 18 of 25, 2 extra | 12 |
| Second | 8 | 5 right, 1 wrong | 5 | 8 of 13, 1 extra | 8 |
| Third, the reader in this folder | 6 | 4 right, 1 wrong | 3 | 17 of 22, 1 extra | 5 |

Read these with care:
- Each round was scored once, with the reader frozen first. We improved it between rounds, so the first two rounds describe earlier versions. The third is the version here, and six policies is a small test.
- On the second round alone the simple way did slightly better: 6 right against 5, though with 2 wrong against 1.
- We wrote the answers ourselves, with no second reader. One of the policies contradicts itself.
- Some policies list what the patient pays, not what is taken off. The reader has mixed these up.
- For these reasons no line is used until a person approves it beside its quote.

The policies belong to the hospitals and are not in this folder. To score your own, see the top of `tests/eval/score.ts`.

## Limits

- The federal rule for non-profit hospitals only. State laws can ask for more.
- Holdtag counts 240 days, or longer if the policy says so. It doesn't track the 30 days that follow a hospital's written notice.
- Policies that are scans can't be read. Type the lines in.
- Files go in and out as CSV. There is no direct connection to collection systems.
- It doesn't send messages to patients, and it doesn't write or check your legal notices.

See `docs/PRODUCT.md`, `docs/MARKET.md`, `STATUS.md`, `DATA_LICENSES.md` and `brand/BRAND.md`.

## Licence

AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.

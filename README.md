# Phaseline Apps

A small catalogue of subscription apps for Indian businesses, reached from one hub. The hub is at `/`.

| App | Where | Status |
| --- | --- | --- |
| Gym management | `/gym` | Built |
| Coaching and tuition management | | Not started (separate design) |
| Omni B2B | linked from the hub only | Set `NEXT_PUBLIC_OMNI_URL` |

The gym app is for the owner and front desk only. Members never log in, and the app never sends members anything.

## Run it on your machine

You need Node 24 or newer.

```bash
npm install
npm run db          # starts a throwaway local Postgres on port 54329 (keep this window open)
npm run db:init     # creates the tables
npm run dev         # http://localhost:3000
```

`.env.local` already holds local-only values. See `.env.example` for every setting.

## Check it

```bash
npm test                                   # 14 unit tests: fee dates, month ends, financial years, retention, CSV
npx tsc --noEmit && npm run lint
npm run build && npm start                 # production build
```

The browser tests drive a real Chromium against a running server. They need the fake mail, push and AI services in `tests/e2e/test.env`:

```bash
node --env-file=tests/e2e/test.env node_modules/next/dist/bin/next start -p 3300
BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part0.mjs   # ... part16.mjs  (part 11 starts its own server on 3302 and a fake Razorpay on 3996; part 16 uses 3303 and 3995)
```

Part 9 is the database test. It loads 5,000 members and 20,000 payments, fires parallel and double requests, and switches the database off and back on to see that the app survives. `tests/e2e/speed.mjs` loads the main screens on a slowed-down phone. Part 8 also needs a local certificate (see the top of `tests/e2e/part8.mjs`). Never put `tests/e2e/test.env` in a real environment: it switches off certificate checks.

## How it is built

- Next.js 16, App Router, server components and server actions. Plain `pg` against Postgres, no ORM.
- Every query is scoped by the gym id from the signed session cookie. There is no way to read another gym's rows from a page.
- Two layouts, chosen by CSS: bottom tabs and cards on phones, sidebar and tables on desktop.
- Colours come from CSS variables. Eight presets plus a custom colour, light, dark or automatic.
- Dates are IST strings (`YYYY-MM-DD`) and money is whole rupees. All fee rules are in `src/lib/fees-logic.ts`, which has no imports and is unit tested.
- Member photos also get a 96 px copy, so lists load small images instead of full photos.
- Responses carry security headers (no framing, no content sniffing, camera allowed only on this site). If the database is down the app shows a plain "could not load" screen and recovers by itself when it is back.
- Photos and logos are stored in Postgres and served through checked routes. This is fine for hundreds of gyms. Move them to object storage if the database grows large.

## Fee rules, as in Fitness Future

- Next due date is the old due date plus the months paid for, never the payment day. The first payment counts from the joined date.
- Month ends clamp: 31 Jan plus 1 month is 28 or 29 Feb.
- A payment that does not reach the future leaves the member overdue.
- The same member, amount and method within 10 seconds is ignored.
- Editing or deleting a payment never changes the due date.
- Payments are kept 18 months. A daily job emails the owner a CSV for each closed financial year (April to March). A payment is deleted only after its year's CSV was accepted by the mail provider. With no mail key, nothing is ever deleted.

## Settings that switch things on

Everything optional is off until its key exists. Nothing breaks without them.

| Setting | Turns on |
| --- | --- |
| `RESEND_API_KEY` | Owner emails: daily summary, weekly report, trial notice, yearly CSV. Without it emails are only written to `email_log`. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Push alerts to the owner's phone (toggle in Settings). |
| `ANTHROPIC_API_KEY` | "Ask your gym" chat, and one AI sentence in the daily email. |
| `NEXT_PUBLIC_OMNI_URL` | The Omni B2B link on the hub. |
| `TRIAL_DOMAIN` | **Leave empty in production.** Each gym's free-trial link is then `https://app.phaseline.in/gym/t/<gym-name>` (decision of 27 Dec 2026: the `phaseline.in` DNS stays at Hostinger, where Vercel cannot issue a wildcard certificate). If set, the link becomes `<gym-name>.<TRIAL_DOMAIN>` (for example `localhost:3300` in the browser tests), which needs wildcard DNS and a wildcard domain on the host; names like `www`, `app` and `omni` can then never be a gym's address. The `/gym/t/<name>` path keeps working either way. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID` | Billing. With all three set, every gym must subscribe (no free trial) and the owner gets a Billing page. Price and period live in the Razorpay plan. Without them the app is free to use, as in local work. |
| `RAZORPAY_WEBHOOK_SECRET` | Lets Razorpay tell the app about renewals, failed payments and cancellations. Webhook URL: `/api/razorpay/webhook`, events `subscription.*`. |
| `APP_URL` | Required in production. The address password-reset links point to. |

## Going live (not done yet, needs the owner of Phaseline)

1. Create a Supabase project. Run `db/schema.sql` in its SQL editor (it also turns on row level security for every table; run it again after adding a table). Use the pooled connection string, because each running copy of the app opens up to 10 connections. Set `DATABASE_URL` (pooled string) and `DATABASE_SSL=1`. Optional, once: `alter role postgres set statement_timeout = '15s';` (the app also gives up on a query after 15 s by itself).
2. Create a Vercel project for this folder. **Free (Hobby) plan for now:** `vercel.json` has one daily run (21:00 India time, which Hobby may start up to an hour late). One run does about 57 gyms, so it covers up to about 50 gyms; past that, some gyms would get no daily mail. **When you take real payments or pass about 50 gyms, upgrade to Pro and put these two entries back in `vercel.json`** (the job is built to carry on across calls): `{ "path": "/api/cron/daily", "schedule": "30,35,40,45,50,55 15 * * *" }` and `{ "path": "/api/cron/daily", "schedule": "*/5 16 * * *" }`. Set `SESSION_SECRET`, `CRON_SECRET` and the keys above. `vercel.json` already schedules the daily job at 21:00 India time and calls it again every 5 minutes for about 90 minutes: each call does as many gyms as fit in its time limit and the next one carries on (measured 57 gyms a call with an assumed 1.5 s AI and 0.3 s email delay, so the 18 calls a day cover about 1,000 gyms; watch the first big run). Needs the Pro plan.
3. Point `app.phaseline.in` at it: `phaseline.in`'s DNS stays at Hostinger, so add one `CNAME` record named `app` with the value Vercel shows after you add the domain to the project. Do not change the nameservers, do not add a `*` record, and do not add a second SPF record. Gym trial links are `https://app.phaseline.in/gym/t/<gym-name>` (leave `TRIAL_DOMAIN` empty). Use Vercel Pro (Hobby bars commercial use) and a new Supabase Pro project in Mumbai (not the one that holds other products).
4. Add a link to it from the Phaseline site.
5. In Razorpay: create a monthly Plan at Rs 999 (the price lives there, never in the code), add the webhook, and set the four `RAZORPAY_*` values and `APP_URL` on Vercel. Use test keys first and make one test payment end to end. Gyms made before billing was switched on must subscribe too.

## Billing and password reset

- Subscribe: the owner taps Subscribe, Razorpay Checkout opens, and after payment the app asks Razorpay for the real state. Webhooks and a daily check do the same, so a lost or late message cannot leave the wrong state.
- Failed renewal: the gym keeps working for 5 days after the paid period ends while Razorpay retries. The owner gets a banner and two emails (the first day and the last day), then the app turns view-only.
- Cancel: stops the next charge; the gym works until the paid period ends. After that the app is view-only (see below).
- Forgot password: a one-time link (valid 1 hour, newest only) is emailed. It also ends any session that was open.

## How long data is kept (set by the owner of Phaseline)

| What | Rule |
|---|---|
| Unpaid gym | 5 days after the paid period ends the app turns **view-only** (owner and front desk can look, search, call, WhatsApp, download CSVs, pay, cancel or delete the account; adding, editing, deleting and Spotter AI are off, with a banner). 3 months after that the whole gym is erased. The owner is emailed 1 month, 1 week and 1 day before (the last one carries all data as CSV). Paying at any time restores everything. The emails are a courtesy: if one fails, the erase still happens on the day. |
| Delete my account (Settings) | Razorpay is cancelled immediately, all data is emailed, the gym is switched off for 30 days (log in and press Restore to come back), a last email goes the day before, then everything is erased (even if that email failed). |
| Members | Owner can delete one for good; their payments go too. Active members unpaid for 3+ months (or never paid) are listed on Alerts: Keep (asks again in 3 months) or Delete. Never deleted automatically. |
| Payments and expenses | Emailed as a yearly CSV per financial year, deleted after 18 months once that email was accepted. |
| Free trials | Asked after 1 month (Keep or Delete); unanswered ones are deleted 2 weeks later. Converted ones are deleted a month after they became members. |
| Activity log, email log | 12 months. Password-reset emails keep no text. |
| Job records | 3 months, except the yearly-archive records, which stay. |
| Billing events | Kept (without the gym once it is erased). |
| Spotter AI questions | Saved with names, member numbers, phone numbers and emails masked and no gym attached (owners can switch it off in Settings). Emailed every Monday to `TRAINING_EMAIL` as a CSV and then deleted. Answers are never saved. |

All of this is done by the daily job (`src/lib/lifecycle.ts`, rules in `src/lib/lifecycle-logic.ts`). This is a product decision, not legal advice: have someone who knows Indian data-protection rules check the wording on the sign-up page and Spotter AI page.

## Legal pages

`/gym/privacy`, `/gym/terms`, `/gym/refunds` (cancellation and refunds) and `/gym/contact` (with the Grievance Officer). They are linked from the intro, login and sign-up screens, the trial page, the phone menu and the desktop sidebar. They describe the real behaviour of the app, name no vendor or tool (they say "our payment partner", "an AI service provider" and so on), and the app's own screens do the same. If you change how the app handles data, change these pages and the date in `src/lib/legal.ts` in the same commit. Part 17 of the browser tests checks the pages, the links and that no vendor name appears. Before going live set `LEGAL_NAME`, `LEGAL_ADDRESS`, `GRIEVANCE_OFFICER` (and `SUPPORT_EMAIL`, `SUPPORT_PHONE` if different); payment providers ask for a full postal address and a named grievance officer.

## Known limits

- Billing has been tested against a fake Razorpay that follows its documented behaviour, not the real one. Do a test-mode payment before going live.
- GST invoices for the subscription itself are not built. Razorpay sends its own receipts.
- A gym that cancels cannot subscribe again until its paid period ends (this avoids charging twice).

- Offline: pages you opened are readable offline. A page opened only by tapping shows as unavailable if you hard-reload it offline; the overview and anything you load directly are saved as full pages. Changes cannot be saved offline.
- Lists show 50 rows at a time with a "Show 50 more" link, so a big gym stays fast. Totals and alert counts are always the true numbers.
- Resetting a staff member's password, or removing them, ends any session they have open, at once.
- Not checked here: real email and push delivery, the real AI, Supabase, and any browser other than Chromium. Run through each once after going live.
- Rate limits live in Postgres. They are fine for this size and would move to Redis at much larger scale.

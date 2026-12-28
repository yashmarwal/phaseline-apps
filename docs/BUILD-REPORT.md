# Build report: Phaseline Apps, Gym management

Built and checked on this laptop only. Nothing is deployed, no cloud project exists, DNS and the live Phaseline site are untouched.

## What exists

- Hub at `/` (Gym live, Coaching and tuition "Coming soon", Omni B2B link once `NEXT_PUBLIC_OMNI_URL` is set).
- Gym app at `/gym`: sign up, log in, members with photo, payments and due dates, alerts, daily pop-up, free-trial page and list, expenses, reports, CSV export, staff (front desk), activity log, calculator, search (Ctrl/Cmd+K), settings with 8 colour themes plus a custom colour, light and dark mode.
- Separate phone layout (bottom tabs, cards) and desktop layout (sidebar, tables).
- Installs like an app, opened pages work offline (read only).
- Owner emails (daily, weekly, trial notice, yearly CSV), push alerts, and "Ask your gym" chat. All three are off until their keys are set.

## What was checked, and how

Run against a production build (`npm run build`, `next start`) with a real Chromium and a real Postgres.

| Check | Result |
| --- | --- |
| TypeScript and lint | clean |
| Part 0: foundation, sign up, themes, both layouts, calculator | 9 checks pass |
| Part 1: members and photos | 15 pass |
| Part 2: fees and payments | 13 pass |
| Part 3: alerts, overview, daily pop-up | 9 pass |
| Part 4: free-trial page and list | 14 pass |
| Part 5: daily, weekly and yearly jobs, 18-month rule, no repeats | 8 pass |
| Part 6: staff, activity log, front-desk limits, sessions end on reset and removal | 10 pass |
| Part 7: expenses, reports, exports, search | 11 pass |
| Part 8: install, offline, push, AI chat (against fake services) | 13 pass |
| Part 9: database (below) | 15 pass |
| Part 10: owner and staff password reset | 11 pass |
| Part 11: Razorpay billing against a fake Razorpay | 16 pass |
| Part 12: regression tests for bugs the test agents found | 16 pass |
| Unit tests (adds billing rules, themes, amounts, phones, dates) | 24 of 24 pass |

Part 9 details: 5,000 members and 20,000 payments, every screen answers in about 8 to 120 ms on the server. 40 parallel requests all succeed. 12 members added at the same moment get 12 different, gap-free numbers. A double click adds one member. Six different payments at once move the due date exactly six months. Six identical payments at once record once. Eight identical trial requests make one row. With the database switched off the app answers an error screen in about 22 ms and stays alive; when it comes back, it recovers by itself. A database that hangs gives up after 5 seconds. Dropped idle connections do not crash it.

## Independent test agents

After the build, four separate agents tested it without being able to change the code: security attack, phone and desktop UI and accessibility, functional logic, and a billing and reset review.

- **Security:** found nothing exploitable (other gyms' data, forged sessions, staff replaying owner actions, injection, XSS, hostile uploads, forged Host header on reset links). It could not check the billing lock because billing was off on its server; part 11 covers that.
- **Billing review:** 12 findings, all fixed: member search, photos and push signup ignored the subscription lock; a hung Razorpay held a database row and could stall the pool; an old unpaid subscription was replaced so a late payment could be orphaned; cancel at period end did not match how Razorpay reports it; reset timing revealed which emails have accounts; plus smaller items.
- **Functional:** 10 bugs, all fixed. The worst: every validation error wiped the whole form. Also: members who left could not be found, the Trials page could hide new requests, names sorted by capital letters, "12,5" stored as 125, letters accepted in phone numbers, one NUL character caused a 500, impossible dates caused errors.
- **UI:** 15 findings. Fixed: add member with no photo failed silently, plain white 404 page, Back button leaving the page instead of closing dialogs, custom and dark accent colours disappearing in dark mode, small tap targets, cramped members table, empty overview, no price or subscription note on signup when billing is on, skip-to-content link. Not changed: the search box needs two Esc presses (it is a standard search field), the floating + button can cover a row's Call button, the member profile is long on a phone.

Still open from the agents (small): offline, saving a payment shows the generic error screen and the typed data is lost; if a login expires in the middle of a form the user lands on login without a message; duplicate phone numbers between members are accepted without a warning; a trial can reveal whether a number belongs to a member.

## Speed

Phone with 4x slower processor, 1.6 Mbps, 150 ms delay, nothing cached (`tests/e2e/speed.mjs`):

- Members, payments, alerts, trials, reports, add member: main content visible in 650 to 770 ms.
- Overview: the numbers and lists are visible at about 750 ms. The "Needs your attention today" pop-up opens when the page scripts finish, about 1.8 s on this slowed phone, and the test counts that as the slowest paint. On a normal phone it is faster. Only the pop-up is late, not the page.
- Page weight is 165 to 200 KB per screen (lists were over 1 MB before the 96 px photo copies).

## Fixed while hardening

Database pool crash on a dropped connection, no connection or query time limits, failed rollbacks, no error screen, alert counts capped at 200 (now true totals), password reset leaving old sessions open, missing security headers, big photos in lists, lists that grew without limit, two page headings on the overview.

## Not checked (be honest with yourself on these)

- Real Razorpay. Billing was tested against a fake that follows its documented behaviour. In particular, how Razorpay reports a subscription cancelled at the end of the period (still "active" with a scheduled change) comes from its documentation, not from a live check: make one test-mode payment, cancel it and check the Billing page.
- Real email delivery (Resend), real push on real phones, the real Claude answers. These were tested against fake local services that behave like the real ones.
- Supabase. The app was tested on a local Postgres of the same kind.
- Browsers other than Chromium, and real phones. Safari on iPhone handles install and push differently and needs a look.
- The price. It lives in the Razorpay plan you create.
- GST invoices for the subscription itself (Razorpay sends its own receipts).

## Going live

See "Going live" in `README.md`. It needs you: Supabase project, Vercel project and its keys, DNS for app.phaseline.in, and the link on the Phaseline site.

## Start it locally

```
npm run db        # local database, leave it running
npm run db:init   # first time only
npm run dev       # http://localhost:3200
```

# Phaseline Apps: hub and Gym Management app (design)

Date: 2026-12-24. Status: approved by Yash in conversation (feature list finalised line by line; he then told Claude to write this doc and build it).

## Intent and why

Phaseline (phaseline.in) is a B2B software and websites agency. Yash wants a small catalogue of subscription apps at **app.phaseline.in**, reached from a new section on the Phaseline site. The site itself stays as it is.

First app: **Gym management**, for gym owners and staff only. Members never log in and the app never messages members. It replaces the notebook or the clunky software at the front desk. It is derived from the admin side of Fitness Future Gym (`C:\Users\yash\Desktop\fitness future`), a real gym's panel, with most of the member side removed.

Second app (later, separate brainstorm): Coaching and tuition management, same foundation. Omni B2B is an existing product and is only linked from the hub. Slots 4 and 5 are empty.

## Goals

- Owner signs up, creates a gym, and runs fees, members and trials from a phone or a PC.
- One plan, everything included. Price decided later. Billing for Phaseline's own subscription is NOT in this build.
- Installable from the browser (PWA), opens instantly, works offline for viewing.
- Different UI on phone and desktop. Easy, professional, themeable per gym.
- Fee logic identical to Fitness Future (see Fees).

## Non-goals and anti-goals

- No member logins, member messages, WhatsApp/SMS sending, PDFs of any kind.
- Dropped on purpose: multi-branch, member import, freeze, GST invoices, discounts and refunds, attendance, holidays, partial payments, trainers and PT packs, price lists, BMI calculator, auto-block.
- Anti-goal: it must not feel slow or cluttered. A feature that adds a spinner is a failure.

## Constraints

- Stack follows Fitness Future and Phaseline: Next.js (App Router) + TypeScript + Tailwind, Postgres (Supabase in production), Vercel.
- Everything built and verified locally. Nothing deployed, no cloud project created, no DNS touched, live site untouched, until Yash says so.
- Copy rules from Yash: no em dashes, no jargon, specific not vague.
- India: dates in IST, rupees, phone numbers 10 digit.

## Approaches considered

1. **One Next.js project, hub at `/`, each app a route group (`/gym`, later `/coaching`)** , one deploy at app.phaseline.in, shared login code, theme, UI kit and database. Cheapest to build and to add app 2. Chosen.
2. One project per app on separate subdomains. Cleaner isolation, but duplicates auth, UI and deploys for every new app. Rejected for now.
3. Pure client app talking to Supabase directly with row level security. Fast to start but puts fee logic and tenant isolation in the browser and makes the yearly archive, emails and cron awkward. Rejected.

Database access: plain `pg` against `DATABASE_URL` (Supabase Postgres in production, an embedded local Postgres for development and tests). No ORM. Every query is scoped by `gym_id` taken from the session, never from the request. Photos are stored in Postgres as small compressed `bytea` (about 40 to 80 KB each), served only to a logged-in user of the same gym. Ceiling: a very large number of gyms means moving photos to object storage.

Auth: own email + password (scrypt) with a signed cookie session. Roles: `owner`, `front_desk`.

## Information architecture

- `/` hub: the catalogue (Gym management live, Coaching "coming soon", Omni B2B external link).
- `/gym/signup`, `/gym/login`: create or enter a gym.
- `/gym/app/...`: the signed-in app. Phone shell: bottom tab bar (Home, Members, Payments, More) and sheets. Desktop shell: left sidebar and tables. Same data layer and components below the shell.
- `/gym/t/[slug]`: public free-trial form, in the gym's own theme and logo.
- `/api/cron/*`: daily summary, weekly report, yearly archive, retention cleanup, secured by `CRON_SECRET`.

## Final gym feature list (the scope)

1. **Setup**: gym name, logo, address, timings, optional GST number, member-number prefix (locked after setup), plan durations offered (1, 3, 6, 12 months), photo consent note, theme.
2. **Members**: number `PREFIX-1001` upward, unique within the gym, editable with duplicate check, per-gym counter. Name, phone, email, date of birth, address, plan, last amount, due date, joined date, staff notes. Photo required (camera or upload, compressed on the device before upload). Status: active, paused, left. Search by name, phone or number. Filters: unpaid, due soon, new joinees, status. Tap-to-call and tap-to-WhatsApp (wa.me link, the app sends nothing).
3. **Fees** (copied from Fitness Future):
   - Record payment: member, amount typed (prefilled with last amount), method upi/cash/manual, duration 1/3/6/12 months.
   - Same member, amount and method within 10 seconds is ignored.
   - Next due = current due date + months, never from the payment day. First payment anchors on joined date. Day-of-month clamps (Jan 31 + 1 month = Feb 28/29). A payment that does not reach a future date leaves the member overdue.
   - Each payment sets the member's plan label (Monthly, Quarterly, Half-Yearly, Annual) and last amount.
   - Edit payment changes amount and method only. Delete removes only the record. Neither touches the due date.
   - History on screen, no PDFs. IST dates. Revenue this month and 12 months from paid payments.
   - Payments older than 18 months are deleted by a daily job, only after the yearly financial-year (April to March) CSV has been emailed to the owner.
4. **Alerts (admin only)**: fee overdue, due within 3 days, birthdays this week, trial not converted (no plan 2+ days). Daily popup with whatever is above zero.
5. **Free trial form**: public per-gym page: name, phone, email, shift. Same phone cannot register twice. Lands in the Trials list, emails the owner, converts to a member in one step.
6. **Emails to the owner only**: daily summary (counts, payments today and total, month so far, overdue and due-soon counts, new members, new trials, birthdays, optional AI paragraph), new trial notice, weekly report, yearly payments CSV. Without an email key they are logged to the console and stored, as in Fitness Future.
7. **Staff**: owner and front desk (front desk cannot see revenue or expenses). Audit log of actions.
8. **Reports and extras**: overview dashboard, expenses log with profit, CSV export of members and payments, plain calculator pop-up (no "use amount" button), command palette (Ctrl/Cmd K), read-only AI chat (needs an API key), offline viewing, push notifications to the owner (needs push keys).

## UI decisions

- Two shells (phone, desktop) chosen by breakpoint, shared screens and components.
- Themes: 8 presets, light and dark each, plus one custom accent colour. Text colour is computed from the accent for readable contrast. Theme and logo also apply to the public trial page.
- Speed target: every screen opens in under 1 s on a mid-range Android on 4G. Tactics: server components with streaming, list data cached on device (stale-while-revalidate), optimistic updates for payments and member edits, small JS, database in Mumbai next to the server in production.

## Data model (per gym, all tables carry `gym_id`)

`gyms`, `users` (owner, front_desk), `members` (+ `photo` bytea), `payments`, `trials`, `expenses`, `audit_log`, `email_log`, `push_subscriptions`, `member_counters` (per gym). Money as integer rupees.

## Build order (each part verified before the next)

0. Scaffold, embedded Postgres, schema, auth, gym signup, themes, the two shells.
1. Members and photo.
2. Fees and revenue (unit-tested logic).
3. Alerts, overview, daily popup.
4. Trials and public form.
5. Emails and cron jobs.
6. Staff roles and audit log.
7. Expenses, CSV export, calculator, command palette.
8. PWA offline, push, AI chat. Hub page.

## Verification

Pure logic (due-date math, duplicate guard, retention, member numbers) has runnable tests. Every screen is driven in a real headless browser at phone and desktop sizes with screenshots and checks for tenant isolation (gym A cannot read gym B), role limits and console errors.

## Left to Yash (not done without his go-ahead)

Create the Supabase project and set `DATABASE_URL`; email provider key; push (VAPID) keys; AI key; DNS and Vercel project for app.phaseline.in; the Omni B2B URL for the hub; the link section on the Phaseline site; Phaseline's own subscription billing and price.

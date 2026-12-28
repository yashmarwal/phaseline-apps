# Campus Core (school fee desk): design

Status: DRAFT for owner approval. Nothing is built. Date: 27 December 2026.
Research behind this: nine reports from a six-agent team plus a second round of fact-checking, critique and gap-filling (scratchpad folder `school\01` to `09`). This document is the decision record. Where a claim is not primary-source verified it is marked [U].

## 1. Intent and why

Phaseline's second app is a school app. Owner wants it efficient, easy, safe with children's data, and able to remind parents about fees over WhatsApp. After research, the first product is the narrow, most painful slice: **fee collection and fee follow-up**, not a full school ERP. Full ERP breaks the other wishes (easy, safe) and misses the April 2027 session.

Name: **Campus Core** (confirmed by Yash 28 Dec 2026; trademark check still to do). It lives at its own host (proposal: `school.phaseline.in`), separate from the gym app.

## 2. Owner decisions (27 Dec 2026)

| # | Decision |
|---|---|
| 1 | A full production app, code-complete and tested, by 4 January 2027, working around the clock. Clarified by owner 27 Dec. Real children's data still waits for the safety gates in section 10 (signed data agreement, outside review, restore drill); "built" and "open to real data" are two different dates. |
| 2 | No GST for now (turnover under the Rs 20 lakh threshold [U, CA to confirm]). Register when the threshold is crossed. |
| 3 | First schools: owner does demos in person. |
| 4 | Acquisition: online ads plus demo visits. |
| 5 | Price: **Rs 5,999 per school per month**, flat. |
| 6 | Segment: schools and pre-schools only. No coaching centres. |
| 7 | No dedicated fee-week support commitment. Instead, each school chooses in Settings how it wants fee reminders: monthly, or only in the first 10 days of the month. (Owner's wording was "remind the schools when the fee gets due"; read here as parents' reminders on a school-chosen schedule.) |
| 8 | Deploy the gym app first, in the morning of 28 Dec 2026. |

## 3. Goals, non-goals, anti-goals

**Goals**
- Fee at the counter in about 20 seconds, search to receipt.
- Owner or principal sees today's collection and who has a balance, without asking the clerk.
- Parents get clear, neutral WhatsApp reminders and receipts that staff approved.
- Children's data is minimal, separated per school, logged, and recoverable.

**Non-goals (v1)**: attendance, notices, exams, report cards, certificates, timetable, transport, payroll, parent login, automatic WhatsApp API sending, online fee collection inside the app.

**Anti-goals (failure even if it technically works)**
- A reminder with the wrong amount or to the wrong parent.
- A fee-defaulter list visible to teachers, parents or groups.
- Staff keeping the paper book plus the app (double entry).
- A leak of any child's record.
- Totals that disagree with the cash drawer or bank.

## 4. Constraints

- One owner plus AI. Fee windows (1st to 10th) need a support plan.
- Phaseline never holds or routes school money. Parents pay the school's own account. (RBI payment aggregator rules; Phaseline is not licensed.)
- Children's data: DPDP Act 2023 and Rules 2025. Main duties start about 13 May 2027 (13 or 14 May, check the Gazette). School contracts say "will comply from 13 May 2027". The school is the data fiduciary, Phaseline the processor.
- The school exemption (Rule 12 and Fourth Schedule) covers only tracking and behavioural monitoring for educational activity or safety. It does not cover fee ledgers, photos, marketing or vendor reuse of data. Verifiable parental consent and per-purpose consent records are still built in.
- Phaseline must keep one year of logs of processing it does for each school (Rules 6 and 8) and report breaches to the Board and affected people without delay, detail within 72 hours. CERT-In: report incidents in 6 hours, keep logs 180 days in India.
- Delhi School Fees Act 2025: in force from 10 Dec 2025 but under challenge in the Delhi High Court, with interim orders. Section 13 fines coercive recovery (Rs 50,000 per student per violation). So: no blocking of results, classes, attendance, transfer certificate or app access because of dues. Delhi rules are settings that warn, not hard-coded blocks. Fee module has a "legacy fee, no committee yet" mode.
- WhatsApp: schools use their own number and account (Meta limits are per account). Fee reminders and receipts are Utility templates only if specific and neutral. Words like "defaulter", "last notice", "legal action" risk rejection and 7.5 times higher pricing. Never mix fee facts with promotions. Every WhatsApp account in India must be billed in INR from 1 Jan 2027.
- Do not store: Aadhaar, medical details, caste or income certificate numbers, bank details, biometrics, photos. APAAR and PEN are optional free text only.
- No claims of "100% secure", "bank-grade" or "DPDP compliant". Say "built to support your DPDP duties".
- Brand rules from the gym app apply: no em dashes, no jargon, no vendor names in user-facing copy, never the TWO acronym.

## 5. Approaches considered

| Option | Scope | Build days | Outcome |
|---|---|---|---|
| **A. Fee Desk** | Students and guardians (Excel import), fee structures, plans, concessions, counter, immutable receipts, dues list, day close, staff-run WhatsApp queue, roles, audit, backups, request log | about 40 | **Chosen direction** |
| B. Office suite | A plus attendance, notices, enquiry, certificates, API WhatsApp | 62 to 70 | After one real fee cycle |
| C. Full ERP | B plus exams, report cards, rollover, transport | 100 to 110 | Rejected: misses 2027 session, head-on with free and cheap rivals |
| D. Done-for-you service | Excel plus school's WhatsApp plus payment links, run by Phaseline | 5 to 10 | Fallback and a cheap validation step |
| E. Coaching variant | Fee core with monthly batches | 30 to 35 | Owner ruled out |

Owner's answers assume A. Confirm before building production code.

## 6. Pricing and business

- Rs 5,999 per school per month, no per-student fee, no module prices. Proposal: includes up to 600 students; above that, talk.
- Risk to test in demos: competitors list Rs 49 to 150 per student per year, or Rs 7,500 to 23,000 flat per year. Rs 5,999 per month is Rs 71,988 a year, which is 3 to 10 times typical. For a 300-student school it is about Rs 20 per student per month. It is credible only if sold as premium (fast counter, safety, a human who answers). Keep an option for a smaller tier if three demos in a row price-reject. This is a hypothesis, not a fact.
- Pilot offer (proposal, owner to confirm): first month in advance, credited to the first invoice, replacing the earlier Rs 5,000 deposit idea. Onboarding (Excel import and training) Rs 3,000 to 5,000 [owner to confirm].
- Money maths (my arithmetic): 10 schools about Rs 7.2 lakh a year. About 28 schools reach the Rs 20 lakh GST threshold. Year one realistic: 3 to 10 schools.
- Budget before the first paid school (guess, needs quotes): lawyer for policies and agreement, an outside security review, cyber and professional liability insurance (rough Rs 15,000 to 35,000 a year for Rs 1 crore cover [U]).
- Legal form: contracts with schools are better signed by a company or LLP. If Phaseline is a proprietorship a breach claim is personal. Ask a CA.

## 7. Scope

### MUST (first release)
- Student and guardian records: name, class, section, admission number, guardian name and phone, optional email, sibling link.
- Browser-side Excel and CSV import: column mapper, dry run, error file, undo for 24 hours, opening-balance column.
- Classes, sections, one academic year.
- Fee heads, structures, instalments, per-student frozen plan. Concessions as explicit negative lines (sibling, staff ward, RTE flag), approval above a role limit. Late fee optional, off by default.
- Fee counter: search by name, admission number, phone digits, father's name and siblings; amount pre-filled; mode default cash; confirm sheet repeating child's name and class; receipt with amount in words; print A5 and 80 mm thermal; send on WhatsApp. 60-second duplicate-receipt guard.
- Receipts: immutable, gapless numbers per school and financial year, reversal row with reason and approver (never edit or delete), hash chain, emailed day book.
- Dues list: staff-only, masked phone numbers (tap to reveal, logged), class filters, no teacher or parent view, no bulk export without approval and watermark.
- Day close and cashbook; daily summary to the principal with counts and money only, no names.
- WhatsApp reminder queue (tap to send from the school's own number): choose, preview 3 sample messages and counts, approve, send. One message per family. Cap 3 automated reminders per instalment, 1 per family per 3 days. Quiet hours 08:00 to 20:00. Pause and kill switch. "Wrong number" path. STOP handled by staff entry. Amount computed at send time from the ledger.
- Consent record per guardian per purpose, "guardian verified" event at admission, withdrawal. Optional marketing consent off and never a condition.
- Roles: principal, admin, accountant, clerk. One login per person. Two-step login for approvers and anyone seeing unmasked contacts. Session 60 minutes idle, 12 hours absolute. One-tap suspend. Monthly "who has access" email to the principal.
- Audit log of writes, access log of reads and exports, anomaly alert, no personal data in logs.
- Backups to a second provider in India, encrypted, monthly restore drill. Export any time.
- Parent request log (correction, opt-out, access, erasure with reason).
- Per-school privacy notice page, sub-processor list, data processing agreement and terms.

### SHOULD (after one real fee cycle at 3 schools)
Official WhatsApp API on the school's own account (receipts first, then reminders) via a provider behind an adapter; Razorpay reconciliation on the school's own account; attendance with absence alert and offline queue; Hindi screens and bilingual receipt; tuition versus other split and year-end fee certificate; parent fee-statement link (expiring, scoped); controlled CSV export for the accountant; enquiry list; WhatsApp wallet tile.

### LATER
Notices; certificates (transfer certificate shows dues as a warning only); year rollover; exams and report cards; staff attendance; photos (consent, off by default); multi-branch.

### REFUSE
Holding or routing school money; any blocking because of dues; defaulter lists to teachers, parents or groups; free-text broadcasts or marketing through the fee channel; unofficial WhatsApp libraries; messaging students; Aadhaar, medical, caste, bank, biometric, GPS data; AI on children's data, model training, analytics or ad scripts on school screens; editing or deleting receipts; payroll, accounting, learning platform, hostel, library, canteen wallet, gate, per-school custom code for free; go-live or first import in fee week; absolute security claims.

## 8. Design rules (summary of the 15)

1. Deny by default; authorise in the database (single query wrapper plus Postgres row-level security, composite foreign keys, CI tests that fail the build).
2. One person, one login; two-step login for approvers; one-tap suspend.
3. Money is append-only.
4. Phaseline never touches fee money.
5. Bulk messages pass four gates: preview, approval, caps and quiet hours, kill switch.
6. Minimise data; enforce retention.
7. Audit log and access log, kept at least one year, copy in India.
8. Backups to a second provider with restore drills; school export any time.
9. WhatsApp is optional and replaceable; the call list works without it.
10. Staged, reversible import.
11. Tenants separated; personal data kept out of logs.
12. Neutral wording; no shaming.
13. Dues never block anything.
14. Encrypt sensitive columns with per-school keys; deleting a school's key erases it from backups.
15. Do not copy the gym app's weak spots: editable payments, 30-day sessions, photos in the database, uncapped caching of logged-in pages, unverified database certificate.

## 9. Architecture and build

- New repository, hosting project and database for schools. About 15 small files copied from the gym app (date and financial-year helpers, CSV formula guard, rate limiter, mail, image checks, cron loop, lifecycle date rules). No shared package until a third app exists.
- Stack: Next.js and Postgres as in the gym app. Mumbai region. One shared database for all schools. Rough fixed cost 45 to 60 USD a month [U].
- Bulk jobs as chunked background work with idempotency keys. Excel parsed in the staff member's own browser.
- Per-school host by login session, not by sub-domain, in v1.

**Build target: 4 January 2027 (owner decision).** The whole MUST list in section 7 is built to production quality, with the tests in section 11, so that schools can be shown the real product at demos. The estimate for one person was about 40 working days; the owner is compressing it to about 8 days by working around the clock and running parallel agents. The cost of that is risk, so the safety work is not compressed: every build task needs its tests, and independent attack-test agents run before the build counts as done (as for the gym app).

**Two dates, not one.**
- **Built and tested: 4 January.** Demo schools and ads use a demo school filled with fake children. Demo mode is labelled.
- **Open to real children's data: only after Gate 2** (signed data agreement per school, outside security review with no critical finding, restore drill passed, privacy pages read by a lawyer). This is not a code limit. It is what protects Phaseline from a PowerSchool or Illuminate style incident.

**Spikes inside the build:** fee-model realism (three real fee charts), row-level security with the connection pooler, import prototype.

**Reminder schedule (owner decision 7):** a per-school setting with two modes: monthly on the due date, or a window in the first 10 days of each month. The queue still needs staff approval each time in v1.

## 10. Timeline and gates

| Date | What |
|---|---|
| By 3 Jan | Decisions recorded; gym app deployed; demo build; hub page text; pilot offer one-pager; list of target schools; lawyer and CA booked; WhatsApp business verification started; Razorpay partner question asked |
| 4 to 17 Jan | Demos and calls (20 schools); ads live; legal drafts; dry run of 50 WhatsApp messages to volunteers |
| **Gate 1, 18 Jan** | At least 2 schools committed with a paid first month and a signed one-page agreement, at least 8 calls name fee collection a top-3 pain, lawyer says liability can be capped, WhatsApp dry run not restricted, fee-model test passed. Else stop and use the fallback (D plus the gym app) |
| Jan to Feb | Production build on synthetic data |
| **Gate 2, 26 Feb** | Data agreement signed per school, outside security review with no critical finding, restore drill passed. Only then real data |
| March | Shadow mode: staff run old method and app together; compare daily totals for 5 days; first reminder batches with approval |
| **Gate 3, 19 Mar** | Paper receipt book retired, counter median 20 seconds or less, zero wrong-recipient or wrong-amount messages, under 5 support hours per school |
| 1 April | Go-live for schools that pass. No new onboarding in fee week |

Cut line if the build slips (drop in this order): thermal printing, Hindi polish, day-close PDF, concession approval screen, saved filters. Never cut: isolation tests, immutable receipts, consent gate, preview and kill switch, backups and restore, the legal pack.

Expansion gate: add attendance and API WhatsApp only after one full fee cycle at 3 schools with zero wrong-recipient or wrong-amount messages and under 4 support hours per school per month.

## 11. Acceptance criteria (production)

- Tenant isolation: a user of school A cannot read or write any row of school B, by any route, including direct database access with the app role. CI fails if any table lacks a policy.
- Role matrix: each role can do only what the matrix allows; a clerk cannot see salaries, reverse receipts, or reveal contacts without a logged action.
- Receipt numbers: 50 concurrent requests give gapless unique numbers; receipts cannot be updated or deleted; hash chain detects tampering.
- Fee maths: property tests for instalments, concessions, partial payments, advance payments, reversals.
- Consent: no message can be queued without a consent row for that purpose; withdrawal between queue and send blocks the send.
- No personal data in logs, error messages or analytics.
- Import: a 30-student sample is signed off by the school before the full file; an import can be undone within 24 hours.
- Counter: median search-to-receipt of 20 seconds or less in the pilot.
- Restore drill restores yesterday's data into a clean database and totals match.
- Access log records every single-student read and every export.

## 12. Open items

**For the owner**
- Resolved: no fee-week support promise. Residual risk to keep in mind: a break in the first 10 days of a month hits a school at its busiest time. Mitigation inside the product: code freeze in those days once schools are live, and a read-only switch per school.
- Confirm Option A as the first product, the pilot offer (first month in advance, onboarding fee), and the 600-student fair-use line.
- Legal form of Phaseline (company or LLP before signing agreements).
- Budget for lawyer, outside review and insurance before the first paid school.
- Which five schools or pre-schools can you reach, and can you sit one fee counter for two days?

**For a lawyer or CA** (14 items in `07-verification.md`): whether the school exemption lifts consent for admission and fee data; consent for students already enrolled before May 2027; whether the Board can penalise Phaseline directly as a processor; whether showing the school's own Razorpay link stays outside the payment aggregator rules; whether Delhi section 13 is enforceable while the Act is challenged; GST and TDS on Phaseline's invoices; the tuition-fee tax deduction wording; whether the APAAR order affects us.

**Unverified or weak evidence the plan leans on**: willingness to pay Rs 5,999 per month; who signs at a school; support hours per school; whether Meta classes fee reminders as Utility; Razorpay's acceptance of a school-software partner; real school fee charts (the fee model must pass a test on three real ones before the build is trusted).

## 13. What is left to the builder

Table and column details, exact screens, copy, and the message templates (English, Hinglish, Hindi) are in `04-data-architecture.md`, `05-ux-workflows.md` and `03-whatsapp-comms.md`. The builder chooses implementation details that do not change the rules above, and marks those choices.

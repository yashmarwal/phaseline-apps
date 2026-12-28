# Campus Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build, to production quality by 4 January 2027, a fee desk for Indian private schools: Excel import of students and guardians, fee setup, a fast fee counter with immutable receipts, a dues list, day close, and a consent-gated, staff-approved WhatsApp reminder queue. Real children's data waits for Gate 2 in the spec.

**Architecture:** A NEW Next.js app and NEW local Postgres, separate from the gym app. One shared Postgres for all schools, with two isolation locks: every query goes through `withSchool(schoolId, fn)`, and Postgres row-level security (forced, non-bypass app role) enforces the same rule. Money is integer paise in append-only tables with a hash chain. Sensitive columns are encrypted per school. Staff log in, parents never do.

**Tech Stack:** Next.js 16.5.3 (App Router, Turbopack), React 19.3.1, TypeScript, Tailwind 4.3.3, plain `pg`, Node 24 built-in `node:test` and `node:crypto`, `embedded-postgres` for local and tests, Playwright for browser tests. One extra runtime dependency: `read-excel-file` (browser-only, loaded on the import page; my call, see spec section 9).

**Spec:** `C:\Users\yash\Desktop\phaseline-apps\docs\superpowers\specs\2026-12-27-school-fees-design.md`. Reference detail (read before the task named): `...\scratchpad\school\04-data-architecture.md` (tables, RLS, receipts), `05-ux-workflows.md` (screens), `03-whatsapp-comms.md` (templates and caps). Gym app for copying logic: `C:\Users\yash\Desktop\phaseline-apps\src\lib`.

## Global Constraints

- New project folder: `C:\Users\yash\Desktop\phaseline-school` (package name `phaseline-school`). Never edit `phaseline-apps` (read only) or `tansih-creation`. Never put the TWO acronym anywhere; brand is Phaseline, product "Campus Core".
- Runtime dependencies: `next`, `react`, `react-dom`, `pg`, `read-excel-file`. Nothing else at runtime. Dev: typescript, eslint, tailwind, playwright, embedded-postgres, @types/*.
- No ORM. `pg` may be imported only in `src/lib/db.ts` (ESLint `no-restricted-imports` enforces this).
- Money is `bigint` paise in the database and `number` of paise in code (never floats). Display via `inr()`.
- Dates are IST calendar days as `YYYY-MM-DD` strings. Financial year starts 1 April (`schools.fy_start_month` default 4).
- Ports: dev server 3100, production-build test server 3400, embedded Postgres 54330, mock mail 3999, mock Razorpay 3995. (Gym uses 3000, 3300, 54329.)
- DB roles: `app_owner` (migrations only), `app_rw` (web app, no bypass), `app_jobs` (workers, no bypass). Tests that touch the database run as `app_rw`.
- Never store: Aadhaar, medical details, caste or income certificate numbers, bank details, biometrics, photos. APAAR is optional free text. No Aadhaar field anywhere, not even the last 4 digits.
- No personal data (names, phones, dates of birth) in logs, error messages, emails, analytics or WhatsApp template variables other than first name, amount, due date, school name.
- Copy rules for all user-facing text: no em dashes, plain words, no vendor or tech names (say "our payment partner"), no "defaulter", "last notice" or "legal action" anywhere. Reminder wording is neutral ("pending", "balance").
- Nothing blocks a child or a parent because of dues: no feature may withhold results, attendance, certificates or access based on fee status. Dues on a certificate are a warning only.
- Never claim "100% secure" or "DPDP compliant". Say "built to support your DPDP duties".
- Secrets: no real keys in the repo or tests. Tests use fake keys and mock servers. `.env.local` is git-ignored.
- Commit steps are omitted on purpose: do not run `git commit` unless Yash asks. The repo may be `git init`ed for diffs.
- Demo school data is synthetic and every page shows a DEMO banner when `schools.is_demo` is true.

## Review Focus

The spec says what to build; these are inputs it does not spell out that will bite a real school. Each has a test in the task named.

1. **Siblings on one phone.** One reminder per family per event, never listing another child's name or amount. A guardian linked to 3 students gets 1 message with the family total. (Task 11)
2. **Partial and over-payment.** A reminder after a part payment shows the remaining balance computed at send time; an over-payment becomes an advance that the next invoice run consumes; no negative balance shows on any screen. (Tasks 8, 9, 11)
3. **Midnight and year boundary.** A receipt at 23:59 IST on 31 March belongs to the old financial year with the old series; one at 00:00 on 1 April starts series 1 of the new year; "first 10 days" reminders use IST dates, not UTC. (Tasks 8, 11)
4. **Dirty phones and amounts in import.** Phones with +91, spaces, two numbers in one cell, 9 digits, or letters; fee balances typed as "Rs. 1,200/-" or "-500" or blank; a guardian with no valid phone. Each yields a visible row-level error or warning with the row number, never a silent skip and never a half-created student. (Task 7)
5. **Double click, retry and two clerks.** Two clerks pressing Collect on the same student within a second, and one clerk double-clicking, create exactly one receipt each with gapless numbers. (Task 9)

---

## File structure (new project `phaseline-school`)

```
db/migrations/0001_core.sql ... NNNN_*.sql     numbered, run by scripts/migrate.mjs
scripts/dev-db.mjs, migrate.mjs, seed-demo.mjs, backup.mjs, verify-ledger.mjs
src/lib/db.ts            withSchool, callDefiner (only file importing pg)
src/lib/money.ts         paise helpers, inr(), amountInWords(), splitLargestRemainder()
src/lib/dates.ts         istDate(), financialYearOf(), addDays(), addMonthsClamped(), isRealDate()  (copied from gym fees-logic.ts)
src/lib/crypto.ts        field encryption, key wrapping, blind index, token hashing
src/lib/totp.ts          RFC 6238
src/lib/perms.ts         PERMS constant, can()
src/lib/session.ts       sessions table, requireSession(), requirePerm(), stepUp()
src/lib/auth.ts          password hashing, lockout, invites, resets
src/lib/audit.ts         auditWrite(), accessLog(), chain hashing
src/lib/ratelimit.ts     copied, keys hashed
src/lib/students.ts      student and guardian queries and writes
src/lib/import-logic.ts  mapping guess, normalisation, validation (pure)
src/lib/fees-logic.ts    installments, concessions, balances (pure)
src/lib/fees.ts          heads, structures, plans, invoice generation
src/lib/ledger.ts        createReceipt, reverseReceipt, verifyChain, dayClose
src/lib/consent.ts       consent_log reads and writes
src/lib/reminders.ts     eligibility, batches, caps, schedule, wa.me redirect
src/lib/templates.ts     reminder and receipt wording (en, Hinglish, hi)
src/lib/mail.ts, billing.ts, billing-logic.ts, razorpay.ts, lifecycle-logic.ts   adapted from gym
src/app/(auth)/login, mfa, forgot, reset/[token], invite/[token]
src/app/app/...          routes in spec section 6.2 limited to v1 pages
src/app/legal/...        privacy, terms, refunds, contact; src/app/privacy/[slug]; src/app/request/[slug]
src/app/api/cron/daily/route.ts, src/app/api/jobs/tick/route.ts, src/app/api/razorpay/webhook/route.ts
tests/*.test.ts          pure unit tests
tests/db/*.test.ts       database tests run as app_rw (npm run test:db)
tests/e2e/part*.mjs      Playwright parts
```

---

### Task 0: Project scaffold and tooling

**Files:**
- Create: whole `phaseline-school` project (package.json, tsconfig.json, next.config.ts, eslint.config.mjs, .env.example, .gitignore, README.md)
- Create: `src/lib/dates.ts` (copy of the pure date helpers from gym `src/lib/fees-logic.ts`: `istDate`, `addDays`, `addMonthsClamped`, `daysBetween`, `financialYearOf`, `isRealDate`, `normalizePhone`), `src/lib/csv.ts` (copy of gym `csv.ts`), `src/lib/ratelimit.ts` (copy; keys become `sha256(key)` hex)
- Create: `scripts/dev-db.mjs` (embedded Postgres on 54330, data dir `.data/pg`)
- Test: `tests/dates.test.ts` (copy the gym's date tests), `tests/csv.test.ts`

**Interfaces:**
- Produces: `istDate(d?: Date): string`; `financialYearOf(date: string, fyStartMonth?: number): string` returning `"2026-27"`; `normalizePhone(raw: string): string | null` returning 10 digits or null; `rateLimit(key: string, max: number, windowSec: number): Promise<boolean>` (true = allowed).
- npm scripts: `dev` (port 3100), `build`, `start`, `lint`, `db` (dev-db), `db:migrate`, `test` (`node --test tests/*.test.ts`), `test:db` (starts embedded Postgres, migrates, runs `tests/db/*.test.ts` as `app_rw`).

- [ ] **Step 1:** Create the project with the same versions as `phaseline-apps/package.json` (next 16.5.3, react 19.3.1, tailwind 4.3.3, typescript, eslint 10, embedded-postgres, playwright) plus `read-excel-file`. Add the `no-restricted-imports` ESLint rule banning `pg` outside `src/lib/db.ts` and `src/lib/ratelimit.ts` only if ratelimit uses `withSystem` (decide in Step 3; default: ratelimit uses `callDefiner`, so only db.ts imports `pg`).
- [ ] **Step 2:** Copy the three pure files and their tests; adapt imports. Run `npm test`. Expected: all copied tests pass.
- [ ] **Step 3:** `rateLimit` hashes its key with sha256 before storing and takes the client IP from `x-real-ip` (Vercel) never the first `x-forwarded-for` value.
- [ ] **Step 4:** `npm run db` starts Postgres on 54330 and prints nothing but "ready". `npm run lint` and `npx tsc --noEmit` pass on the empty app. Next.js dev server starts on 3100 and serves a placeholder page.

### Task 1: Database foundation, roles, row-level security, `withSchool`

**Files:**
- Create: `db/migrations/0001_core.sql`, `scripts/migrate.mjs`, `src/lib/db.ts`
- Test: `tests/db/isolation.test.ts`, `tests/db/schema-rls.test.ts`

**Interfaces:**
- Produces:
  - `withSchool<T>(schoolId: string, fn: (tx: Tx) => Promise<T>): Promise<T>` where `type Tx = { q<R = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<R[]>; one<R = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<R | null> }`. Opens a transaction on a pooled `app_rw` client, runs `select set_config('app.school_id', $1, true)` after validating `schoolId` as a UUID, runs `fn`, commits or rolls back. Statement timeout 15 s, connect timeout 5 s. NUL bytes stripped from string params.
  - `callDefiner<R>(fn: 'auth_user_by_email' | 'auth_session_by_hash' | 'list_active_schools' | 'rate_limit_hit', args: unknown[]): Promise<R[]>`: runs `select * from <fn>(...)` outside any school scope. These are the only functions that cross tenants.
  - Migration 0001 creates roles `app_owner`, `app_rw`, `app_jobs`; tables `schools`, `school_keys`, `users`, `sessions`, `password_resets`, `rate_limits`, `schema_migrations`; SECURITY DEFINER functions above; and a SQL helper `enable_tenant_rls(tbl regclass)` that runs `enable` + `force row level security` and creates policy `tenant` using `school_id = nullif(current_setting('app.school_id', true), '')::uuid` for both `using` and `with check`. Every later migration that creates a tenant table must call `select enable_tenant_rls('tbl')`.
  - `schools` policy: `id = nullif(current_setting('app.school_id', true), '')::uuid`.

- [ ] **Step 1: Write failing DB tests** (as `app_rw`): `isolation.test.ts`: create schools A and B as owner; with `app.school_id = A` SELECT on `users`, `sessions` returns no B rows; INSERT into `users` with `school_id = B` fails; UPDATE and DELETE of a B row affect 0 rows; with no `app.school_id` set every tenant table returns 0 rows. `schema-rls.test.ts`: every table with a `school_id` column has `relforcerowsecurity = true` and at least one policy; every table without `school_id` is in the allowlist `['schools','schema_migrations','rate_limits']`.
- [ ] **Step 2:** Run `npm run test:db`. Expected: FAIL (no migration yet).
- [ ] **Step 3:** Implement migration 0001, `migrate.mjs` (applies pending files in order as `app_owner`, records in `schema_migrations`, runs inside a transaction per file), and `db.ts`.
- [ ] **Step 4:** Run `npm run test:db`. Expected: PASS. Also assert in a test that `app_rw` cannot `create table`, `truncate` or `set role app_owner`.
- [ ] **Step 5:** Verify a forgotten policy fails the build: add a temporary table without `enable_tenant_rls` in a scratch migration, confirm `schema-rls` fails, then remove it.

### Task 2: Crypto, TOTP, money

**Files:**
- Create: `src/lib/crypto.ts`, `src/lib/totp.ts`, `src/lib/money.ts`
- Test: `tests/crypto.test.ts`, `tests/totp.test.ts`, `tests/money.test.ts`

**Interfaces:**
- Produces (crypto): `wrapKey(kek: Buffer, dek: Buffer): Buffer`, `unwrapKey(kek: Buffer, wrapped: Buffer): Buffer`, `encField(dek: Buffer, keyVersion: number, aad: string, plain: string): Buffer` (format `v1 | keyVersion(1 byte) | nonce(12) | ciphertext | tag(16)`, AES-256-GCM, `aad` is `${schoolId}|${table}.${column}`), `decField(dek: Buffer, aad: string, blob: Buffer): string` (throws on wrong aad, tampering or wrong key), `blindIndex(pepper: Buffer, normalizedPhone: string): Buffer` (HMAC-SHA256), `newToken(): { raw: string; hash: Buffer }` (256-bit random, sha256 hash), `hashToken(raw: string): Buffer`.
- Produces (totp): `newSecret(): string` (base32), `totpCode(secret: string, atMs: number): string`, `verifyTotp(secret: string, code: string, atMs: number, lastUsedStep?: number): { ok: boolean; step: number }` (window of one 30-second step either side; a step at or below `lastUsedStep` is refused).
- Produces (money): `inr(paise: number): string` (en-IN grouping, `"Rs 1,23,456.00"` with no symbol font dependency), `parseRupeesToPaise(raw: string): number | null` (accepts "1,200", "Rs. 1,200/-", "1200.50"; rejects negative, letters, more than 2 decimals, blank), `amountInWords(paise: number, lang: "en" | "hi"): string`, `splitLargestRemainder(total: number, parts: number): number[]` (sums exactly to total, difference between parts at most 1 paise), `percentOf(paise: number, pctBasisPoints: number): number` (round half up).

- [ ] **Step 1: Write failing tests.** Crypto: round trip; wrong `aad` throws; flipping one byte throws; same plaintext encrypts to different blobs; `wrapKey`/`unwrapKey` round trip; `blindIndex` is deterministic and differs per pepper. TOTP: RFC 6238 test vectors (SHA-1, secret `GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ`, T=59 gives `287082`, T=1111111109 gives `081804`); one step of drift accepted, two refused; a reused step refused. Money: `inr(12345678)` is `Rs 1,23,456.78`; `parseRupeesToPaise("Rs. 1,200/-")` is `120000`; `parseRupeesToPaise("-500")`, `("abc")`, `("")`, `("1.234")` are null; `amountInWords(12345600,"en")` is `One Lakh Twenty Three Thousand Four Hundred Fifty Six Rupees Only`; Hindi golden for 100000 and 1234567; `splitLargestRemainder(10000, 3)` is `[3334,3333,3333]`; property loop of 500 random totals and part counts always sums exactly.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the three files with `node:crypto` only (no dependency). Base32 and word lists are inline.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.

### Task 3: Authentication, sessions, permissions

**Files:**
- Create: `db/migrations/0002_auth.sql` (adds `users.mfa_secret_enc`, `users.mfa_last_step`, `users.recovery_codes_hash`, `failed_logins`, `locked_until`, `status`; `invites` table), `src/lib/perms.ts`, `src/lib/auth.ts`, `src/lib/session.ts`
- Create: pages `src/app/(auth)/login/page.tsx`, `mfa/page.tsx`, `forgot`, `reset/[token]`, `invite/[token]` and their server actions; `src/app/app/settings/security/page.tsx` (enable MFA, recovery codes, active sessions, sign out everywhere)
- Test: `tests/perms.test.ts`, `tests/db/auth.test.ts`, `tests/e2e/part1-auth.mjs`

**Interfaces:**
- Consumes: Task 1 `withSchool`, `callDefiner`; Task 2 `newToken`, `verifyTotp`.
- Produces (perms): `type Role = "principal" | "admin" | "office" | "accountant" | "teacher" | "viewer"`; `PERMS: Record<Perm, readonly Role[]>` with these permission keys (exact strings): `student.view`, `student.edit`, `student.import`, `guardian.reveal`, `fee.structure.edit`, `fee.invoice.generate`, `fee.collect`, `fee.reverse.request`, `fee.reverse.approve`, `fee.concession.request`, `fee.concession.approve`, `fee.dayclose`, `fee.dayclose.reopen`, `fee.reports`, `reminders.send`, `reminders.settings`, `export.run`, `users.manage`, `audit.view`, `requests.handle`, `school.settings`, `billing.manage`; `can(role: Role, perm: Perm): boolean`. Matrix per spec section 2.2 of report 04 (teacher has none of the fee permissions; office has `fee.collect`, `student.edit`, `student.import`, `reminders.send`; accountant has fee permissions but not `student.edit`; viewer has `student.view` and `fee.reports` only; only principal has `fee.reverse.approve`, `fee.concession.approve`, `fee.dayclose.reopen`, `billing.manage`).
- Produces (session): `type Session = { sessionId: string; userId: string; schoolId: string; role: Role; name: string; schoolName: string; isDemo: boolean; mfaVerified: boolean; stepUpAt: number | null }`; `requireSession(): Promise<Session>` (redirects to `/login`); `requirePerm(perm: Perm): Promise<Session>` (404 when forbidden, never 403); `stepUp(session: Session, passwordOrCode: string): Promise<boolean>`; cookie `__Host-pls` HttpOnly Secure SameSite=Lax (Secure waived only when `NODE_ENV !== "production"`), holds the raw 256-bit id, DB stores sha256. Idle timeout 60 minutes (30 for principal, admin, accountant), absolute 12 hours. Sessions die on password change, role change, suspension, or `schools.session_epoch` bump.
- MFA is required for principal, admin and accountant: a session without `mfaVerified` can only reach `/login/mfa` and `/app/settings/security`.
- Password: scrypt (N=2^15, r=8, p=1), minimum 10 characters, rejects the 1,000 most common passwords (list inline) and a password equal to the email or school name. Lockout: 8 failures per email per 15 minutes; same error for unknown email and wrong password.

- [ ] **Step 1: Write failing tests.** `perms.test.ts` has a table of every permission by every role, written out in full, and a check that `Object.keys(PERMS)` equals the table's keys (adding a permission without a row fails). `auth.test.ts` (DB): lockout after 8 failures; unknown email and wrong password return the same message; session revoked on password change and on `session_epoch` bump; idle timeout; recovery code works once; TOTP replay of the same step refused; invite link works once and expires after 72 hours; `auth_user_by_email` returns nothing for a suspended user. `part1-auth.mjs`: sign in as a principal without MFA lands on the MFA setup page and cannot open `/app/fees`; after enabling MFA and re-login the app opens; a teacher requesting `/app/fees/collect` gets the not-found page; all auth pages have `no-store`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Session lookup uses `auth_session_by_hash`. The first principal for a school is created by `scripts/create-school.mjs <schoolName> <principalEmail>`, which prints a one-time invite link (no public sign-up in v1).
- [ ] **Step 4:** Run `npm test`, `npm run test:db`, then the e2e part. Expected: PASS.

### Task 4: Audit log, access log, security headers

**Files:**
- Create: `db/migrations/0003_audit.sql` (tables `audit_log`, `access_log`, `error_events`, grants and `forbid_change()` triggers), `src/lib/audit.ts`, `src/lib/logger.ts`
- Modify: `next.config.ts` (headers), `src/app/layout.tsx`, `public/sw.js`
- Test: `tests/db/audit.test.ts`, `tests/e2e/part2-headers.mjs`

**Interfaces:**
- Consumes: Task 1 helpers, Task 3 `Session`.
- Produces: `auditWrite(tx: Tx, s: Session, action: string, entityType: string, entityId: string | null, details?: Record<string, string | number | boolean | null>): Promise<void>` (appends a row with `prev_hash` and `row_hash` per school; `details` holds field NAMES and ids only, a runtime check rejects keys named like `name`, `phone`, `dob`, `email`, `address`); `accessLog(tx: Tx, s: Session, action: "student.view" | "student.reveal" | "guardian.reveal_phone" | "student.search" | "list.view" | "export.download", target?: { studentId?: string; guardianId?: string; count?: number }): Promise<void>` (synchronous insert in the same request; failure fails the request for `*.reveal*` and `export.download`, logs to `error_events` and continues for the rest); `logError(scope: string, err: unknown): void` (writes class and a scrubbed message, no params or bodies).
- Headers on every response: `Content-Security-Policy` with a per-request nonce (script and style self plus nonce, `frame-ancestors 'none'`), `Strict-Transport-Security: max-age=63072000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` denying camera, microphone and geolocation. `Cache-Control: no-store` on `/app/*`, `/login*` and every API route. `/robots.txt` disallows all. `public/sw.js` caches only `/_next/static` and icons, never HTML or JSON.
- `audit_log`, `access_log`, `error_events`: `app_rw` has `select, insert` only; update, delete and truncate are revoked and a trigger raises `P0001`.

- [ ] **Step 1: Write failing tests.** DB: `app_rw` cannot update or delete `audit_log` or `access_log` (both the grant and the trigger); hash chain verifies for 50 rows and a one-byte change as owner is detected by `verifyAuditChain(schoolId)` which names the first broken row; `auditWrite` with `details: { name: "Asha" }` throws. E2E: response headers contain the CSP with a nonce that changes per request, HSTS, `no-store` on `/app` and `/login`, no `X-Powered-By`; the service worker script contains no `/app` caching and a fetch of a visited `/app` page while offline shows the offline page, not stale children's data.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 5: App shell and school setup

**Files:**
- Create: `src/components/AppShell.tsx`, `Nav.tsx`, `AccountPanel.tsx`, `DemoBanner.tsx` (copy the gym's layout approach: bottom dock on phone, sidebar on desktop, role-filtered nav via `navFor(role)`); `src/app/app/layout.tsx`, `src/app/app/page.tsx` (home), settings pages: `settings/school` (name, board, address, receipt prefix, FY start, reminder schedule mode, quiet hours), `settings/classes` (classes and sections for the active academic year), `settings/users` (invite, change role, suspend)
- Create: `db/migrations/0004_academic.sql` (`academic_years`, `classes`, `sections`, `number_series`, all with `enable_tenant_rls`)
- Test: `tests/e2e/part3-setup.mjs`

**Interfaces:**
- Produces: `navFor(role: Role): { href: string; label: string; icon: string }[]` (principal and accountant: Home, Students, Fees, Dues, Reminders, Settings; office: Home, Students, Fees collect, Dues, Reminders; teacher: Home, Students; viewer: Home, Dues). Forbidden items are removed, not greyed out. `schools.settings jsonb` keys used later: `reminderMode: "monthly" | "first10"`, `quietStart: "20:00"`, `quietEnd: "08:00"`, `lateFeeRule: null | {...}`, `receiptPrefix: string`.
- Home screen shows exactly five items for principal and accountant, from real data or an honest empty state: today's collection, pending balance total, receipts today count, reminders waiting for approval, failed or skipped messages. No charts, no invented numbers.

- [ ] **Step 1: Write the e2e part** (fails first): principal creates classes Nursery to 5 with sections A and B, invites an office user, the office user accepts and signs in and sees no Settings > users link; the DEMO banner shows only for a demo school; at 390 px width the bottom dock shows 4 to 5 items and no horizontal scroll.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement with the gym's design tokens (copy `globals.css` themes). **Step 4:** Run. Expected: PASS.

### Task 6: Students and guardians

**Files:**
- Create: `db/migrations/0005_students.sql` (`students`, `enrollments`, `families`, `guardians`, `student_guardians`, `consent_log`, `student_changes`; composite foreign keys on `(school_id, id)`), `src/lib/students.ts`
- Create: pages `students` (search list), `students/new`, `students/[id]` (profile, guardians, siblings, consent state, change history), actions
- Modify: `src/lib/crypto.ts` consumers: guardian phone, email and address stored with `encField`; `phone_hash` blind index; `phone_last4` plaintext
- Test: `tests/db/students.test.ts`, `tests/e2e/part4-students.mjs`

**Interfaces:**
- Consumes: Tasks 1 to 4.
- Produces: `getDek(tx: Tx, schoolId: string): Promise<{ dek: Buffer; version: number }>` (creates the school's wrapped key on first use; KEK from env `KEK_B64`, pepper from `PEPPER_B64`); `createStudent(tx, s, input: { name: string; classId: string; sectionId: string; admissionNo?: string; dob?: string; gender?: "f"|"m"|"o"|"na"; guardians: { name: string; relation: string; phone: string; isPrimaryPayer: boolean }[]; familyId?: string }): Promise<{ id: string }>` (admission number from series `ADM` when blank; refuses a guardian phone that fails `normalizePhone`); `searchStudents(tx, s, q: string, limit?: number): Promise<{ id: string; name: string; admissionNo: string; className: string; sectionName: string; guardianName: string; phoneMasked: string }[]>` (matches name, admission number, phone last 4, guardian name, trigram; page size at most 100; writes one `student.search` access-log row); `revealGuardianPhone(tx, s, guardianId): Promise<string>` (needs `guardian.reveal`, writes `guardian.reveal_phone` access log, rate limited); `proposeFamilies(tx, s): Promise<{ guardianPhoneHash: string; studentIds: string[] }[]>` (siblings are proposed, never auto-linked).
- Teacher scope: a teacher sees only students whose section is assigned to them (`teacher_assignments` table in this migration); other ids return not found.
- No fields for Aadhaar, caste, religion, medical, photo or income. A free-text note field is not created.
- Masked phone format `98XXXXXX21`. Lists never render unmasked phones.

- [ ] **Step 1: Write failing tests.** DB: composite FK prevents attaching school B's guardian to school A's student; `phone_hash` equal for `+91 98765 43210` and `9876543210`; two students sharing a guardian phone appear in `proposeFamilies` but are not linked; ciphertext columns contain no plaintext phone (select raw bytes, assert the 10 digits are absent); decrypting with another school's DEK throws. E2E: search by name, admission number and last 4 digits; list shows masked phone and Reveal adds exactly one `guardian.reveal_phone` row; clerk reveal works, teacher reveal is 404; teacher of section 5A requesting a 6B student id gets the not-found page.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 7: Excel and CSV import

**Files:**
- Create: `src/lib/import-logic.ts` (pure), `db/migrations/0006_import.sql` (`import_batches`, `import_rows`; `students.import_batch_id`), `src/app/app/students/import/page.tsx` and client component `ImportWizard.tsx`, actions `previewImport`, `commitImport`, `undoImport`
- Test: `tests/import-logic.test.ts`, `tests/db/import.test.ts`, `tests/e2e/part5-import.mjs`, fixtures `tests/fixtures/school-a.csv`, `school-b-messy.csv` (merged-header style, Hindi names, "5th A", "V-B", dates `12.3.14`, two phones in one cell)

**Interfaces:**
- Produces (pure): `guessMapping(headers: string[]): Record<string, string | null>` (target keys: `name`, `class`, `section`, `admissionNo`, `dob`, `guardianName`, `phone`, `phone2`, `openingBalance`; English and Hindi header aliases); `normalizeClass(raw: string, known: string[]): string | null` ("1st", "I", "Class 1", "one" all map to "1"; "Nur", "Nursery", "KG1" map via the school's class list or null); `parseDob(raw: string, order: "dmy" | "mdy"): string | null` (rejects a date that makes the child under 2 or over 20 for the stated class as a warning); `validateRow(row, ctx): { errors: string[]; warnings: string[]; normalized: NormalizedRow | null }`; `parseBalance(raw: string): { paise: number | null; error?: string }` (blank is 0; text or negative is an error, never silently 0).
- Server: `previewImport(batch: { rows: RawRow[]; mapping: Mapping; dobOrder: "dmy"|"mdy"; declaredConsent: { whatsappFee: boolean; method: string; date: string } }): Promise<{ batchId: string; toCreate: number; toSkip: number; errors: { row: number; column: string; message: string; value: string }[]; warnings: { row: number; message: string }[] }>` writes only `import_rows`, never `students`. `commitImport(batchId)` creates students in transactions of 500 rows, tags `import_batch_id`, creates `opening_balance` plan items from the balance column, and writes `consent_log` rows with method `import_declared` only when the checkbox was ticked. `undoImport(batchId)` removes the batch's students that have no payments and no later edits, within 24 hours; refuses otherwise with the reason.
- The browser parses `.xlsx` with `read-excel-file` (dynamic import on this page only) and `.csv` with a built-in parser, sends rows in chunks of 500. Cap 5 MB and 10,000 rows. Raw rows in `import_rows` are deleted after 7 days by the daily job.

- [ ] **Step 1: Write failing tests.** Pure: the Review Focus case 4 table (phones `+91 98765 43210`, `98765 43210 / 91234 56789`, `987654321`, `abcdefghij`, blank; balances `Rs. 1,200/-`, `-500`, `twelve`, blank) with expected errors and warnings; class label variants; date `12.3.14` with both orders; duplicate admission numbers inside the file and against existing students; siblings sharing a phone proposed as a family; a file of 10,000 rows validates in under 5 seconds. DB: preview writes zero rows to `students`; commit of a 1,200-row file creates 1,200 students and the same number of `import_declared` consent rows only when ticked; undo removes them; undo refuses after a payment exists. E2E: upload the messy fixture, map columns, see the error list with row numbers, download the error CSV, fix and re-upload, commit, find a student by search.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 8: Fees model, plans and invoice generation

**Files:**
- Create: `db/migrations/0007_fees.sql` (`fee_heads`, `fee_structures`, `fee_structure_lines`, `fee_structure_installments`, `student_fee_plans`, `student_fee_plan_items`, `concession_types`, `student_concessions`, `invoices`, `invoice_lines`, `approvals`), `src/lib/fees-logic.ts`, `src/lib/fees.ts`
- Create: pages `fees/structures`, `fees/plans`, `fees/invoices`, actions
- Test: `tests/fees-logic.test.ts` (including property loops), `tests/db/fees.test.ts`, `tests/e2e/part6-fees.mjs`

**Interfaces:**
- Produces (pure): `buildInstallments(totalPaise: number, schedule: "once"|"monthly"|"quarterly"|"half_yearly"|"annual", firstDue: string, count?: number): { seq: number; label: string; dueOn: string; amountPaise: number }[]` (uses `splitLargestRemainder`; sum is exact); `applyConcession(linePaise: number, c: { mode: "percent" | "flat"; value: number }): number` (returns a negative number, never more than the line); `lineBalance(lineAmount: number, receipts: number, reversals: number): number`.
- Produces (server): `generateInvoices(tx, s, opts: { academicYearId: string; classId?: string; dueFrom: string; dueTo: string; dryRun: boolean }): Promise<{ invoices: number; lines: number; totalPaise: number; skippedExisting: number }>` (set-based SQL; idempotent through `unique (school_id, plan_id, due_on, period_label)`; dry run writes nothing; consumes advance credit); `freezePlan(tx, s, studentId, academicYearId, structureId): Promise<{ planId: string }>` copies the structure lines into plan items; later edits to a structure never change an existing plan; `v_line_balance` view (security invoker so RLS applies).
- `invoice_lines` become immutable once any allocation references the invoice (trigger); corrections are `adjustment` lines with an approval row. A late fee exists only as an optional rule in `schools.settings.lateFeeRule`, null by default, and when set it creates `fine` lines on generation with the approval reference stored.
- A "legacy fee, no committee yet" label on structures (`structures.basis text check in ('legacy','committee_approved','other')`) shows on invoices; it changes no maths.

- [ ] **Step 1: Write failing tests.** Pure and property (500 seeded random cases each): instalments always sum exactly to the total and differ by at most 1 paise; invoice total equals the sum of lines; a percent concession never exceeds the line; applying then revoking a concession restores the original total. DB: running `generateInvoices` twice gives `skippedExisting` equal to the first run's invoice count and creates nothing; changing a structure after a plan is frozen leaves that plan's amounts unchanged; dry run writes zero rows; a student with an advance credit gets it applied to the next generated invoice; trigger refuses editing a line after an allocation exists. E2E: set up heads, a Class 5 structure with 4 quarterly instalments and a transport head, assign to a student, generate, see the invoice.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 9: Concessions, approvals and the receipt ledger

**Files:**
- Create: `db/migrations/0008_ledger.sql` (`payments`, `payment_allocations`, `day_closes`, `cash_movements`; revoke update, delete, truncate; `forbid_change()` triggers; deferred constraint "allocations sum to payment amount"; unique `(school_id, series, fy_label, seq)` and `(school_id, idempotency_key)`), `src/lib/ledger.ts`, `src/lib/approvals.ts`
- Test: `tests/db/ledger.test.ts`, `tests/ledger-logic.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 4, 8.
- Produces: `createReceipt(tx, s, input: { idempotencyKey: string; guardianId: string | null; mode: "cash"|"upi"|"cheque"|"bank_transfer"|"card"; reference?: string; receivedOn: string; allocations: { invoiceLineId: string; studentId: string; amountPaise: number }[]; advancePaise?: { studentId: string; amountPaise: number } }): Promise<{ paymentId: string; receiptNo: string; replay: boolean }>`. Behaviour: locks the `number_series` row for `(school, 'R', fyLabel)` in the same transaction, inserts the payment with `receipt_no = "<prefix>/<fy>/<6-digit seq>"`, `prev_hash` from the series head, `row_hash = sha256(prev_hash || school_id || receipt_no || kind || amount || mode || received_on || guardian || allocations_digest)`, updates the series head, all in one commit. The same `idempotencyKey` returns the original receipt with `replay: true`. Refuses: amount of zero; an allocation larger than the line balance (the surplus must be passed as `advancePaise`); a `receivedOn` on or before the last closed day unless an approved `backdate` approval exists; an allocation for a student of another school (composite FK).
- `reverseReceipt(tx, s, paymentId: string, approvalId: string, reason: string): Promise<{ reversalId: string; receiptNo: string }>` (needs `fee.reverse.approve`; inserts a `kind='reversal'` payment with series `CN` and mirror allocations; refuses a second reversal of the same receipt; never updates the original).
- `verifyChain(tx, fyLabel: string): Promise<{ ok: boolean; checked: number; brokenAt?: string }>`.
- `requestApproval(tx, s, action: "reverse_payment"|"concession"|"adjustment"|"backdate"|"reopen_day", payload: Record<string, string | number>): Promise<{ id: string }>` and `decideApproval(tx, s, id: string, decision: "approved" | "rejected", note: string): Promise<void>`; a principal may approve their own request only if `stepUp` was within 10 minutes.
- `fyLabel` comes from `financialYearOf(receivedOn, school.fy_start_month)` (IST date, so 23:59 IST on 31 March is the old year).

- [ ] **Step 1: Write failing DB tests** (as `app_rw`):
  - 50 concurrent `createReceipt` calls for one school give seq 1..50 with no gap and no duplicate; an error injected after the number is taken leaves no hole (next call gets the same number); two schools number independently; 31 March 23:59 IST and 1 April 00:00 IST fall in different years and series; a new year restarts at 1.
  - Review Focus 5: the same idempotency key sent twice (and three times in parallel) creates one payment; two clerks collecting different amounts on the same student within a second get two receipts with consecutive numbers and the line balance never goes below zero (one of two is refused if together they exceed the balance).
  - `update`, `delete`, `truncate` on `payments`, `payment_allocations`, `day_closes`, `cash_movements` are refused for `app_rw` by grant and by trigger.
  - `verifyChain` passes on clean data; changing one byte as owner, deleting a row, or swapping two rows is detected and names the first broken receipt.
  - Reversal restores every line balance to the exact prior paise; reversing twice is refused; reversal without an approved approval is refused; a reversal is attributed to the day it was made.
  - Property loop: random receipts and reversals leave `sum(receipts) - sum(reversals) = sum(net allocations) + advances` and never leave a negative line balance.
- [ ] **Step 2:** Run `npm run test:db`. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 10: Fee counter, receipt printing

**Files:**
- Create: `src/app/app/fees/collect/page.tsx` + client `Counter.tsx`, `src/app/app/fees/receipts/page.tsx`, `receipts/[id]/page.tsx` (print view), `src/lib/receipt-print.ts`, action `collectFee`
- Test: `tests/e2e/part7-counter.mjs`, `tests/receipt-print.test.ts`

**Interfaces:**
- Consumes: Task 6 `searchStudents`, Task 8 balances, Task 9 `createReceipt`.
- Behaviour (budget in spec section 7): focus starts in search; typing a name, admission number, last 4 digits or father's name lists students with class and total balance; Enter picks the first; the family's siblings show as one tappable group; the amount is pre-filled with the whole balance of the earliest unpaid instalments and can be lowered (partial payment); mode defaults to cash; one confirm sheet repeats the child's name and class and the amount in words; Enter issues; the receipt page opens with print (A5, A4 and 80 mm thermal CSS via `@page`) and a "Send on WhatsApp" link built by `receiptWaLink(guardianPhone, receiptText)` that only opens when the guardian has fee consent. A double-click or retry reuses the same `idempotencyKey` generated when the confirm sheet opens. Closed days and a missing approval show the reason, never a raw error.
- Produces: `amountInWords` is shown on every receipt; a reversed receipt shows a large "CANCELLED, see CN/..." watermark; receipt header shows school name, address, receipt number, date, student name and class, lines, mode and reference, cashier name.

- [ ] **Step 1: Write failing tests.** Unit: receipt text builder never contains another child's name; amount-in-words present. E2E: a clerk collects a partial cash payment in at most 9 key or tap actions; the receipt number increments; the balance on the student page drops by exactly the paid paise; double-clicking Collect creates one receipt; a reversal request by the clerk appears for the principal, and after approval the balance is restored and the receipt shows CANCELLED; the page has no horizontal scroll at 390 px and prints cleanly at 80 mm (screenshot check).
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 11: Dues list, day close, cashbook, principal summary

**Files:**
- Create: `src/app/app/fees/dues/page.tsx`, `fees/day-close/page.tsx`, `fees/cashbook/page.tsx`, `src/lib/dues.ts`, `src/lib/dayclose.ts`, `src/lib/summary.ts`
- Test: `tests/db/dayclose.test.ts`, `tests/e2e/part8-dues.mjs`

**Interfaces:**
- Produces: `listDues(tx, s, filter: { classId?: string; minPaise?: number; olderThanDays?: number }, page: number): Promise<{ rows: { familyKey: string; studentNames: string[]; className: string; balancePaise: number; oldestDueOn: string; phoneMasked: string; lastReminderOn: string | null }[]; totalPaise: number }>` (grouped per family, page size 50, staff-only with permission `fee.reports`, writes one `list.view` access-log row with the count; a teacher has no route to it); `closeDay(tx, s, input: { businessDate: string; counter?: string; countedCashPaise: number; varianceReason?: string }): Promise<{ id: string; headHash: string }>` (expected cash is opening float plus cash receipts minus cash reversals; stores totals per mode, first and last receipt numbers and the chain head; refuses a second close for the same date and counter); `daySummary(tx, s, date: string): Promise<{ receipts: number; collectedPaise: number; byMode: Record<string, number>; pendingPaise: number }>`.
- Dues CSV export needs `export.run`, step-up, a watermark column with the exporter's name and time, and logs `export.download`. Non-principal exports omit phone numbers.
- The daily principal email (and a day-book HTML attached on close) contains counts and money only: no student, guardian or class names.
- A visible note on the dues page: "This list is for office use only. Do not show or share it."

- [ ] **Step 1: Write failing tests.** DB: expected cash equals counted when clean; variance recorded with a reason; a receipt dated into a closed day is refused unless an approved backdate exists and then appears flagged on the next close; two counters close independently; head hash equals the ledger chain head. E2E: dues list groups siblings into one row with a combined balance (Review Focus 1), shows no phone unmasked, teacher cannot open it, export is refused without step-up, summary email text (captured by a mock mail server) contains no seeded student name.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 12: Consent and the WhatsApp reminder queue

**Files:**
- Create: `db/migrations/0009_reminders.sql` (`message_batches`, `message_queue`, `message_log`, settings keys; `message_queue.consent_id not null references consent_log`; unique `(school_id, dedupe_key)`), `src/lib/consent.ts`, `src/lib/reminders.ts`, `src/lib/templates.ts`
- Create: pages `src/app/app/reminders/page.tsx` (new batch: choose class and rule, preview), `reminders/[batchId]/page.tsx` (send queue: one family per card, "Open WhatsApp" then "Mark sent" or "Skip", pause, kill switch), `settings/reminders` (mode monthly or first 10 days, quiet hours, caps), route `src/app/r/[queueId]/route.ts` (server redirect to `https://wa.me/<number>?text=...` after eligibility is re-checked and an access-log row written)
- Test: `tests/reminders-logic.test.ts`, `tests/db/reminders.test.ts`, `tests/e2e/part9-reminders.mjs`

**Interfaces:**
- Produces (pure): `isQuietHour(nowIst: string, quietStart: string, quietEnd: string): boolean`; `windowOpen(mode: "monthly" | "first10", istDate: string, dueOn?: string): boolean` (`first10` is true only on days 1 to 10 of the month by IST date; `monthly` is true on the due date and when the balance is overdue, at most once per cap period); `capAllows(history: { sentOn: string }[], today: string): boolean` (at most 1 per family per 3 days and at most 3 per instalment).
- Produces (server): `previewBatch(tx, s, rule: { classId?: string; minPaise?: number; template: "fee_reminder" }): Promise<{ batchId: string; eligible: number; suppressed: { noConsent: number; invalidPhone: number; doNotContact: number; cap: number; quiet: number; scheduleClosed: number }; samples: { text: string; to: string }[] }>` (3 sample messages with masked numbers; creates no queue rows yet); `approveBatch(tx, s, batchId): Promise<{ queued: number }>` (needs `reminders.send`; computes amounts at this moment from the ledger; one row per family; each row stores the `consent_id` of the latest granted `whatsapp_fee` consent for that guardian and is skipped if none); `markSent`, `skip(reason)`, `pauseBatch`, `killAll(schoolId)` (sets `message_queue` rows to `suppressed`, sets `schools.settings.remindersPaused = true`); the redirect route re-checks consent, quiet hours, cap, kill switch and current balance at click time and refuses with a plain reason instead of redirecting when any fails.
- Produces (templates): `feeReminderText(p: { lang: "en" | "hinglish" | "hi"; guardianName: string; childFirstName: string; className: string; amountRupees: string; dueDate: string; schoolName: string; schoolPhone: string }): string`. Neutral wording, for example en: "Dear {guardian}, this is a reminder from {school}: a fee balance of Rs {amount} for {child} (Class {class}) is pending, due {date}. If you have already paid, please ignore this message. Questions: {phone}. Reply STOP to stop these messages." No variable may be marks, date of birth, category or medical data; a unit test enforces the list of allowed variable names. A family with several children shows `"Rs {total} across your children"` and no other child's name.
- Guardian rules: one message per family per event; skip when `do_not_contact`, no consent row, invalid phone, or schedule closed; a "wrong number" action on a card marks `wa_status = 'invalid'` and stops future sends to that guardian; STOP entered by staff writes a `withdrawn` consent row and suppresses queued rows within the same request.
- Dues, receipts and reminders are never sent in a group; there is no free-text broadcast feature.

- [ ] **Step 1: Write failing tests.** Pure: quiet hours across midnight (20:00 to 08:00); `first10` on 10 April 08:30 IST true, 11 April false, and 10 April 23:30 UTC (which is already 11 April IST) false; cap sequences. DB: no consent means no queue row, with the batch reporting `noConsent`; consent withdrawn between approve and click suppresses the send; a guardian with 3 children gets one queue row with the family total (Review Focus 1); after a part payment the sample text shows the reduced balance (Review Focus 2); kill switch suppresses everything and blocks new batches; a template variable test fails if a forbidden field name appears. E2E: import 12 students with 4 consent rows, preview shows 4 eligible and 8 skipped with reasons, approve, open the first card (the redirect URL is a `wa.me` link whose text contains the amount), mark sent, pause the rest; a second batch the next day inside the 3-day cap shows `cap` suppression; screenshot of the preview page at 390 px.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 13: Privacy pages, request log, legal pages

**Files:**
- Create: `db/migrations/0010_requests.sql` (`data_requests`, `privacy_notice_versions`), `src/app/privacy/[slug]/page.tsx` (school privacy notice from a template with the school's name and contact), `src/app/request/[slug]/page.tsx` (public parent request form, rate limited, honeypot), `src/app/app/requests/page.tsx` (log with due date default received plus 30 days, status steps), `src/app/legal/{privacy,terms,refunds,contact,subprocessors}/page.tsx` (adapt the gym's legal pages; `LegalShell`, `src/lib/legal.ts` env `LEGAL_NAME`, `LEGAL_ADDRESS`, `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `GRIEVANCE_OFFICER`, `GRIEVANCE_EMAIL`)
- Test: `tests/e2e/part10-legal.mjs`

**Interfaces:**
- Consumes: Task 6 consent, Task 4 audit.
- Behaviour: the public request form collects only kind (access, correction, erasure, consent withdrawal, grievance), the child's admission number or name, and a contact number; it never reveals whether a record exists; staff handle it in `/app/requests` (needs `requests.handle`), record the identity check method, the decision and reason (including "legal retention duty"), and the fulfilment date. Consent withdrawal through a request writes a `withdrawn` row.
- Legal copy states plainly: who the school is, that the school is responsible for the data and Phaseline processes it for the school, what is stored and not stored, the processors by role without vendor names ("a hosting provider in India", "an email provider", "a payment partner", "a messaging provider chosen by your school"), retention, rights, the grievance contact, the "will comply from 13 May 2027" wording, and no absolute security claims. The sub-processor page lists roles and countries and a "last updated" date.

- [ ] **Step 1: Write failing e2e tests:** all pages return 200, are linked from the footer and from login, contain no vendor names (grep list: Razorpay, Supabase, Vercel, Meta, Anthropic, Resend, Postgres), contain no em dash, and contain the grievance contact; the request form returns the same page for a real and a fake admission number; the 6th submission from one address in an hour is refused; a submitted request appears for the principal with a due date 30 days out.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 14: Subscription billing and school lifecycle

**Files:**
- Create: `src/lib/razorpay.ts`, `billing.ts`, `billing-logic.ts`, `lifecycle-logic.ts` (adapted from the gym with `gym` renamed `school`), `src/app/app/billing/page.tsx`, `src/app/api/razorpay/webhook/route.ts`, `db/migrations/0011_billing.sql` (Razorpay columns on `schools`, `billing_events`)
- Test: `tests/billing-logic.test.ts`, `tests/lifecycle.test.ts` (adapt the gym's), `tests/e2e/part11-billing.mjs` (fake Razorpay on 3995, test server on 3403)

**Interfaces:**
- Consumes: gym billing code as reference. Price lives in the Razorpay plan (Rs 5,999 per month, flat; the app never hard-codes it). Billing is off until `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID` are set.
- Lifecycle (my call, v1): grace 15 days after the paid period ends, then view-only with export enabled for the principal (write actions blocked, receipts cannot be issued, reminders blocked), warning emails at day 30, 7 and 1 before the end of the view-only window, view-only window 90 days. There is **no automatic erase in v1**: after the window a principal-only script `scripts/erase-school.mjs <schoolId>` exports a package, deletes the school's wrapped data keys (crypto-shred) and then its rows, writing a `retention_actions` row; it needs a typed confirmation and is run by Yash. Legal retention periods are unconfirmed (see spec section 12), so automatic deletion waits for the lawyer.
- Account deletion request by the principal switches the school to view-only, emails a full export, and waits 30 days before the same script may be run.

- [ ] **Step 1: Write failing tests:** adapted lifecycle date table (grace, view-only, warnings, window end); unpaid school in view-only cannot create a receipt, a reminder batch or a student (server refuses, UI hides) but can open receipts, dues and exports; webhook idempotency and signature rejection; billing page shows the next charge date and a cancel button; paid school restored on webhook.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 15: Jobs, backups, ledger verification

**Files:**
- Create: `src/app/api/cron/daily/route.ts`, `src/app/api/jobs/tick/route.ts`, `scripts/backup.mjs`, `scripts/restore-drill.mjs`, `scripts/verify-ledger.mjs`, `db/migrations/0012_jobs.sql` (`job_runs`, `bulk_jobs`)
- Test: `tests/db/jobs.test.ts`, `tests/e2e/part12-restore.mjs`

**Interfaces:**
- Produces: the daily route (bearer `CRON_SECRET`, test params `?date=YYYY-MM-DD&only=<schoolId>`) loops schools through `list_active_schools()` with one `withSchool` per school in try/catch and run-once markers in `job_runs(school_id, job, period)`; jobs: principal summary email (counts and money only), lifecycle, ledger verification (`verifyChain` for the current and previous FY, an email to Yash's `OPS_EMAIL` on a broken chain), audit-chain verification, import-row cleanup (7 days), session cleanup, rate-limit cleanup, access-log anomaly check (more than 200 single-student reads or any `export.download` outside 07:00 to 21:00 IST by one user sends the principal an email with counts only). The tick route processes `bulk_jobs` with `FOR UPDATE SKIP LOCKED` for at most 50 seconds and saves a cursor.
- `scripts/backup.mjs`: `pg_dump` of the database to an encrypted file (AES-256-GCM, key from `BACKUP_KEY_B64`) in `BACKUP_DIR`, with a manifest of row counts and the ledger head hash per school. `scripts/restore-drill.mjs <file>`: restores into a scratch database, then checks row counts equal the manifest, `verifyChain` passes for every school and totals match. Production target (documentation only): a second provider in India; do not build upload code in v1 beyond the `BACKUP_DIR` hook.

- [ ] **Step 1: Write failing tests:** daily run twice on the same date sends one summary; a deliberately corrupted payment hash makes the ledger job report the first broken receipt; backup then restore drill on seeded data passes and a tampered backup file fails to decrypt; anomaly check email contains no names.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 16: Demo school, hub page text, docs

**Files:**
- Create: `scripts/seed-demo.mjs` (school "Demo Public School", `is_demo = true`, 60 synthetic students with invented names and numbers in the 555 range, 3 families of siblings, fee structures for Nursery to 5, a month of receipts, some pending balances, consent on 50 of 60 guardians), `README.md` (run, test, deploy checklist, env variables, retention table, what is not stored), `docs/DEPLOY.md`, `docs/RUNBOOK.md` (breach steps with the 6-hour and 72-hour clocks, backup and restore, suspend a user, kill switch, erase a school)
- Create: `docs/HUB-COPY.md` (the hub page text from the critique report section 8, for later use on the apps hub; do not edit `phaseline-apps/src/app/page.tsx` here)
- Test: `tests/e2e/part13-demo.mjs`

- [ ] **Step 1: Write the e2e part:** seeding twice is idempotent; the demo principal can log in (demo password documented, MFA pre-enrolled with a fixed demo secret printed by the seed script only when `NODE_ENV !== "production"`); every page shows the DEMO banner; no demo phone is a real-looking number.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.

### Task 17: Full verification, independent attack testing, load

**Files:** Create `tests/e2e/part14-load.mjs`, `docs/BUILD-REPORT.md`.

- [ ] **Step 1:** `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run test:db`, then every e2e part 1 to 13 against a production build on port 3400 (`redeploy.sh`-style script in the scratchpad). All pass.
- [ ] **Step 2:** Dispatch four independent review agents with no knowledge of the implementation, as for the gym app: (a) security attack (cross-school reads by id, IDOR on receipts and exports, session fixation, rate-limit bypass, CSP, SQL injection, import abuse, reminder redirect abuse), (b) UI and accessibility at 390 px and desktop including keyboard-only counter use, (c) functional and money (receipt maths, reversals, partial and over-payments, year boundary, day close), (d) privacy (no personal data in logs, emails, messages, errors; consent gating; masked phones). Fix every confirmed bug and re-run the affected parts.
- [ ] **Step 3:** Load test (2,000 students, 20 clerks): 100 parallel receipt requests keep numbers gapless; p95 under 1.5 s on the laptop; stop and restart the database mid-run and confirm no half-written receipt and no duplicate.
- [ ] **Step 4:** Phone speed test as for the gym (4x CPU, 4G): LCP for Counter, Dues and Students under 1.5 s.
- [ ] **Step 5:** Write `docs/BUILD-REPORT.md`: what was verified and how, what was not (real WhatsApp, real Razorpay, real email, Supabase, Safari, real thermal printer, Hindi print on a real device), and the Gate 2 list that must pass before real children's data.

---

## Execution waves (for the 4 January target)

| When | Tasks | Notes |
|---|---|---|
| 27 to 28 Dec | 0, 1, 2 in order; the gym deployment happens on the morning of 28 Dec in parallel (separate task, not in this plan) | Task 2 is pure and can run alongside Task 1 |
| 28 to 29 Dec | 3, 4, then 5 | 5 can start once 3 exposes `requireSession` |
| 29 to 31 Dec | 6, 8 in parallel; then 7 and 9 in parallel | disjoint files, separate migrations |
| 31 Dec to 2 Jan | 10, 11, 12 in parallel after 9 | 12 needs 6 and 11's balances |
| 2 Jan | 13, 14, 15 in parallel | |
| 3 Jan | 16, then 17 | |
| 4 Jan | Fixes from 17, final run, report | Cut line if behind (spec section 10): thermal polish, Hindi polish, day-close PDF, saved filters. Never cut: isolation, immutability, consent gate, preview and kill switch, backups and restore, legal pages |

## Self-review notes

- Spec coverage: roles and MFA (3), audit and read log (4), import (7), fee structures, instalments and concessions (8), immutable receipts with reversal and backdate approvals (9), counter and printing (10), dues, day close, principal summary (11), consent and the staff-approved WhatsApp queue with the monthly or first-10-days schedule (12), request log and legal pages (13), billing and lifecycle (14), backups and restore drill (15), demo school (16), attack testing (17). The "SHOULD" list is deliberately absent.
- Gaps recorded: Hindi screens (`t()`), the parent link pages and the official WhatsApp API are not in this plan (SHOULD). The `late fee` rule UI is minimal (settings JSON plus generation support). KMS for the key-encrypting key is a later upgrade (env var in v1).
- Type consistency: `Session`, `Tx`, `Role`, `Perm`, `withSchool`, `createReceipt`, `financialYearOf`, `normalizePhone` are defined once in Tasks 0 to 3 and 9 and reused with the same names.
- Proportion: this plan states interfaces and tests, not bodies. Algorithms left to the implementer: instalment split, hash chain input order, redirect re-checks.

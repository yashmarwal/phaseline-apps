// Pure date and fee rules, copied from Fitness Future's fee flow. No imports on purpose: runs under node --test.
// Dates are plain "YYYY-MM-DD" strings in Indian time. Money is whole rupees.

export const PLAN_MONTHS = [1, 3, 6, 12] as const;
export type Months = (typeof PLAN_MONTHS)[number];

const PLAN_LABELS: Record<Months, string> = { 1: "Monthly", 3: "Quarterly", 6: "Half-Yearly", 12: "Annual" };

export const DUPLICATE_WINDOW_SECONDS = 10;
export const DUE_SOON_DAYS = 3;
export const BIRTHDAY_DAYS = 7;
export const TRIAL_PENDING_DAYS = 2;
export const RETENTION_MONTHS = 18;

export function isMonths(n: number): n is Months {
  return (PLAN_MONTHS as readonly number[]).includes(n);
}

export function planLabel(months: Months): string {
  return PLAN_LABELS[months];
}

/** Today (or the given instant) as a date in India. */
export function istDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  return [y, m, d];
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function fmt(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Add whole months, clamping the day: Jan 31 + 1 month = Feb 28 (or 29). Negative n goes back. */
export function addMonthsClamped(date: string, n: number): string {
  const [y, m, d] = parts(date);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (((total % 12) + 12) % 12) + 1;
  return fmt(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = parts(from);
  const [ty, tm, td] = parts(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

/**
 * Next due date after a payment. Anchored to the billing cycle, never to the payment day:
 * the current due date, else the joined date (first payment), else today as a last resort.
 * No "if it still lands in the past, start from today": a payment that does not reach the
 * future leaves the member overdue, on purpose.
 */
export function nextDueDate(m: { dueDate: string | null; joinedAt: string | null }, months: Months, today: string = istDate()): string {
  const anchor = m.dueDate ?? m.joinedAt ?? today;
  return addMonthsClamped(anchor, months);
}

export const isOverdue = (due: string | null, today: string): boolean => !!due && due.slice(0, 10) < today;

export const isDueSoon = (due: string | null, today: string, days = DUE_SOON_DAYS): boolean =>
  !!due && due.slice(0, 10) >= today && daysBetween(today, due.slice(0, 10)) <= days;

/** Whole rupees, positive. Accepts "1,200" and spaces. Rejects 0, negatives, decimals, text. */
export function parseAmount(raw: unknown): number | null {
  const t = String(raw ?? "").replace(/[₹\s]/g, "");
  // commas only as thousands separators: 1,500 or 1,50,000. "12,5" or "12,50" is probably a decimal, so it is refused, not guessed.
  if (t.includes(",") && !/^\d{1,3}(,\d{3})+$/.test(t) && !/^\d{1,2}(,\d{2})*,\d{3}$/.test(t)) return null;
  const s = t.replace(/,/g, "");
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 10_000_000 ? n : null;
}

/** 10 digit Indian mobile number from input like "+91 98765 43210" or "098765 43210". */
export function normalizePhone(raw: unknown): string | null {
  if (/[a-z]/i.test(String(raw ?? ""))) return null; // letters mean it is not a phone number; do not quietly drop them
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** Same member, amount and method within the window is a double click, not a second payment. */
export function isDuplicatePayment(
  prev: { amount: number; method: string; paidAt: Date } | null,
  next: { amount: number; method: string },
  now: Date = new Date(),
  windowSeconds = DUPLICATE_WINDOW_SECONDS,
): boolean {
  if (!prev) return false;
  return prev.amount === next.amount && prev.method === next.method && now.getTime() - prev.paidAt.getTime() <= windowSeconds * 1000;
}

/** True if the birthday (month and day) falls today or in the next `days` days. Feb 29 counts as Feb 28 in other years. */
export function birthdayWithin(dob: string | null, today: string, days = BIRTHDAY_DAYS): boolean {
  if (!dob) return false;
  const [, bm, bd] = parts(dob);
  const [ty] = parts(today);
  for (const y of [ty, ty + 1]) {
    const day = Math.min(bd, daysInMonth(y, bm));
    const diff = daysBetween(today, fmt(y, bm, day));
    if (diff >= 0 && diff <= days) return true;
  }
  return false;
}

/** The Indian financial year (1 April to 31 March) that most recently closed. */
export function lastCompletedFinancialYear(now: Date = new Date()): { start: string; end: string; label: string } {
  const [y, m] = parts(istDate(now));
  const endYear = m >= 4 ? y : y - 1;
  const startYear = endYear - 1;
  return { start: `${startYear}-04-01`, end: `${endYear}-03-31`, label: `FY ${startYear}-${String(endYear).slice(2)}` };
}

/** Payments created before this are removed (18 months), always after the yearly archive was sent. */
export function retentionCutoff(now: Date = new Date()): string {
  return addMonthsClamped(istDate(now), -RETENTION_MONTHS);
}

/** First day of the month containing `date`, and the next month's first day. */
export function monthRange(date: string): { start: string; next: string } {
  const [y, m] = parts(date);
  return { start: fmt(y, m, 1), next: addMonthsClamped(fmt(y, m, 1), 1) };
}

export type FinancialYear = { start: string; end: string; label: string };

/** The Indian financial year (1 April to 31 March) a date falls in. */
export function financialYearOf(date: string): FinancialYear {
  const [y, m] = parts(date);
  const startYear = m >= 4 ? y : y - 1;
  const endYear = startYear + 1;
  return { start: `${startYear}-04-01`, end: `${endYear}-03-31`, label: `FY ${startYear}-${String(endYear).slice(2)}` };
}

/** Closed financial years, from the one holding the first payment up to the last closed one, that have not been archived yet. */
export function yearsToArchive(firstPaymentDate: string | null, archivedLabels: Iterable<string>, now: Date = new Date()): FinancialYear[] {
  if (!firstPaymentDate) return [];
  const done = new Set(archivedLabels);
  const last = lastCompletedFinancialYear(now);
  const out: FinancialYear[] = [];
  for (let fy = financialYearOf(firstPaymentDate); fy.end <= last.end; fy = financialYearOf(addDays(fy.end, 1))) {
    if (!done.has(fy.label)) out.push(fy);
  }
  return out;
}

/** A payment may be deleted only when it is older than the cutoff AND its financial year's CSV has been delivered. */
export function canDeletePayment(paidDate: string, cutoff: string, archivedLabels: ReadonlySet<string>): boolean {
  return paidDate < cutoff && archivedLabels.has(financialYearOf(paidDate).label);
}

/** A real calendar date in YYYY-MM-DD form (2026-02-31 is not one). */
export function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; // month 13 gives an invalid Date, which must not throw
}

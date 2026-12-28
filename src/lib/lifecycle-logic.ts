// When data is kept and when it goes. Pure date rules (IST calendar days as YYYY-MM-DD), so they run under node --test.
import { addDays, addMonthsClamped, istDate } from "./fees-logic.ts";
import { GRACE_DAYS } from "./billing-logic.ts";

/** A gym that stopped paying is erased this many months after the app turned view-only, unless the owner comes back. */
export const KEEP_MONTHS = 3;
/** "Delete my account": the gym is switched off for this many days, then erased. Coming back inside that time restores it. */
export const ACCOUNT_DELETE_DAYS = 30;
export const LOG_MONTHS = 12;       // activity log and email log
export const JOB_RUN_MONTHS = 3;    // daily and weekly job records (the yearly-archive records are kept: they prove a year was sent)
export const TRIAL_ASK_MONTHS = 1;  // a free-trial request this old: ask the owner to delete or keep it
export const TRIAL_AUTO_DELETE_DAYS = 14; // ...and if the owner does not answer, delete it this much later

const parts = (d: Date) => istDate(d);

/**
 * The day the app is (or will be) view-only from, or null while a payment is still on its way and no clock should run.
 * Paying subscribers get GRACE_DAYS after the paid period ends; cancelled and stopped ones are view-only at the period end.
 */
export function viewOnlyFrom(g: { status: string; end: Date | null; ending: boolean; createdAt: Date }): string | null {
  if (g.status === "authenticated" || g.status === "creating") return null;
  if (!g.end) return parts(g.createdAt);
  const grace = (g.status === "active" && !g.ending) || g.status === "pending";
  return parts(new Date(g.end.getTime() + (grace ? GRACE_DAYS : 0) * 86_400_000));
}

export const eraseOn = (viewOnlySince: string): string => addMonthsClamped(viewOnlySince, KEEP_MONTHS);

export type Warning = "del-30" | "del-7" | "del-1";
/** The three warning emails: a month, a week and a day before the erase day. */
export const WARNINGS: { id: Warning; days: (erase: string) => string }[] = [
  { id: "del-30", days: (e) => addMonthsClamped(e, -1) },
  { id: "del-7", days: (e) => addDays(e, -7) },
  { id: "del-1", days: (e) => addDays(e, -1) },
];
/** Warnings whose day has come and which are not yet too late (the erase day itself is past warning). Earliest first. */
export const dueWarnings = (erase: string, today: string): Warning[] => (today >= erase ? [] : WARNINGS.filter((w) => w.days(erase) <= today).map((w) => w.id));

/** Account deletion asked on `requested`: erased 30 days later, with the last email the day before. */
export const accountEraseOn = (requested: string): string => addDays(requested, ACCOUNT_DELETE_DAYS);

/** Payment-grace warnings: the day the paid period ended, and the last day before view-only. */
export function graceWarningsDue(periodEnd: string, today: string): ("grace-1" | "grace-2")[] {
  const lock = addDays(periodEnd, GRACE_DAYS);
  if (today < periodEnd || today >= lock) return [];
  return today >= addDays(lock, -1) ? ["grace-1", "grace-2"] : ["grace-1"];
}

export const monthsAgo = (today: string, n: number): string => addMonthsClamped(today, -n);

export type TrialStage = "keep" | "ask" | "delete";
/** What to do with a free-trial request today. Converted ones go a month after they became members; unanswered old ones are auto-deleted. */
export function trialStage(t: { status: string; kept: boolean; created: string; converted: string | null }, today: string): TrialStage {
  const month = monthsAgo(today, TRIAL_ASK_MONTHS);
  if (t.status === "converted") return (t.converted ?? t.created) <= month ? "delete" : "keep";
  if (t.kept) return "keep";
  if (t.created <= addDays(month, -TRIAL_AUTO_DELETE_DAYS)) return "delete";
  return t.created <= month ? "ask" : "keep";
}

/** Days left before an unanswered trial request is deleted (shown to the owner). */
export const trialDaysLeft = (created: string, today: string): number => {
  const deleteOnDay = addDays(addMonthsClamped(created, TRIAL_ASK_MONTHS), TRIAL_AUTO_DELETE_DAYS + 1);
  return Math.max(0, Math.round((Date.parse(deleteOnDay) - Date.parse(today)) / 86_400_000));
};

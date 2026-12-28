import "server-only";
import { q } from "@/lib/db";
import { monthsAgo } from "@/lib/lifecycle-logic";
import { BIRTHDAY_DAYS, addDays, birthdayWithin, daysBetween, istDate, monthRange, TRIAL_PENDING_DAYS } from "@/lib/fees-logic";

export type AlertMember = { id: string; name: string; number: string; phone: string; photo_v: number; due_date: string | null; last_amount: number | null; dob: string | null };
export type TrialAlert = { id: string; name: string; phone: string; shift: string; created_at: Date };

const COLS = "id, name, number, phone, photo_v, due_date, last_amount, dob";

export type Alerts = {
  /** true totals; the lists below are capped at 50 each so a huge gym stays fast */
  totals: { overdue: number; soon: number; trials: number; stale: number };
  overdue: AlertMember[];
  soon: AlertMember[];
  birthdays: (AlertMember & { turning: number; in: number })[];
  trials: TrialAlert[];
  /** active members whose fee has been unpaid for 3 months or more, whom the owner is asked to delete or keep */
  stale: AlertMember[];
};

/** The four lists the owner acts on. Only active members count for fees; birthdays include paused members. */
export async function getAlerts(gymId: string, today = istDate()): Promise<Alerts> {
  const days = Array.from({ length: BIRTHDAY_DAYS + 1 }, (_, i) => addDays(today, i).slice(5));
  if (days.includes("02-28") || days.includes("03-01")) days.push("02-29"); // Feb 29 birthdays count as Feb 28 in other years
  const staleBefore = monthsAgo(today, 3);
  const stale$ = (cut: string) => `status = 'active' and (keep_until is null or keep_until < $2) and ((due_date is not null and due_date < ${cut}) or (due_date is null and joined_at < ${cut}))`;
  const [overdue, soon, dobs, trials, tot, stale] = await Promise.all([
    q<AlertMember>(`select ${COLS} from members where gym_id = $1 and status = 'active' and due_date < $2 order by due_date asc, name limit 50`, [gymId, today]),
    q<AlertMember>(`select ${COLS} from members where gym_id = $1 and status = 'active' and due_date between $2 and $3 order by due_date asc, name limit 50`, [gymId, today, addDays(today, 3)]),
    q<AlertMember>(`select ${COLS} from members where gym_id = $1 and status <> 'left' and to_char(dob, 'MM-DD') = any($2::text[])`, [gymId, days]),
    q<TrialAlert>(`select id, name, phone, shift, created_at from trials where gym_id = $1 and status = 'new' and (created_at at time zone 'Asia/Kolkata')::date <= $2 order by created_at limit 50`, [gymId, addDays(today, -TRIAL_PENDING_DAYS)]),
    q<{ overdue: number; soon: number; trials: number; stale: number }>(
      `select (select count(*) from members where gym_id = $1 and status = 'active' and due_date < $2) overdue,
              (select count(*) from members where gym_id = $1 and status = 'active' and due_date between $2 and $3) soon,
              (select count(*) from trials where gym_id = $1 and status = 'new' and (created_at at time zone 'Asia/Kolkata')::date <= $4) trials,
              (select count(*) from members where gym_id = $1 and ${stale$("$5")}) stale`,
      [gymId, today, addDays(today, 3), addDays(today, -TRIAL_PENDING_DAYS), staleBefore]),
    q<AlertMember>(`select ${COLS} from members where gym_id = $1 and ${stale$("$3")} order by due_date nulls first, name limit 50`, [gymId, today, staleBefore]),
  ]);
  const year = Number(today.slice(0, 4));
  const birthdays = dobs
    .filter((m) => birthdayWithin(m.dob, today))
    .map((m) => {
      const [, bm, bd] = m.dob!.split("-").map(Number);
      const thisYear = `${year}-${String(bm).padStart(2, "0")}-${String(Math.min(bd, new Date(Date.UTC(year, bm, 0)).getUTCDate())).padStart(2, "0")}`;
      const inDays = daysBetween(today, thisYear);
      const when = inDays >= 0 ? inDays : daysBetween(today, `${year + 1}-${thisYear.slice(5)}`);
      return { ...m, in: when, turning: year - Number(m.dob!.slice(0, 4)) + (inDays >= 0 ? 0 : 1) };
    })
    .sort((a, b) => a.in - b.in);
  return { totals: tot[0], overdue, soon, birthdays, trials, stale };
}

export type Counts = { active: number; newThisMonth: number };
export async function memberCounts(gymId: string, today = istDate()): Promise<Counts> {
  const r = await q<{ active: number; fresh: number }>(
    `select count(*) filter (where status = 'active') active, count(*) filter (where status <> 'left' and joined_at >= $2) fresh from members where gym_id = $1`,
    [gymId, monthRange(today).start],
  );
  return { active: r[0].active, newThisMonth: r[0].fresh };
}

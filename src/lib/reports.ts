import "server-only";
import { q, one } from "@/lib/db";
import { askClaude } from "@/lib/ai";
import { emailOwners } from "@/lib/mail";
import { pushOwners } from "@/lib/push";
import { getAlerts } from "@/lib/alerts";
import { toCsv } from "@/lib/csv";
import { inr, fmtDate } from "@/lib/format";
import { addDays, canDeletePayment, monthRange, retentionCutoff, yearsToArchive, type FinancialYear } from "@/lib/fees-logic";

const IST_DAY = "(paid_at at time zone 'Asia/Kolkata')::date";
type Gym = { id: string; name: string };

/** Runs `fn` once per (gym, job, period). A second call for the same period does nothing. */
async function once(gymId: string, job: string, period: string, fn: () => Promise<void>): Promise<boolean> {
  const claimed = await q("insert into job_runs (gym_id, job, period) values ($1,$2,$3) on conflict do nothing returning job", [gymId, job, period]);
  if (!claimed.length) return false;
  try {
    await fn();
  } catch (e) {
    await q("delete from job_runs where gym_id=$1 and job=$2 and period=$3", [gymId, job, period]); // let tomorrow's run try again
    throw e;
  }
  return true;
}

// ---------- daily summary: counts only, no names ----------

export type Daily = { paidCount: number; paidToday: number; monthSoFar: number; overdue: number; soon: number; newMembers: number; newTrials: number; birthdays: number };

export async function dailyFigures(gymId: string, today: string): Promise<Daily> {
  const { start, next } = monthRange(today);
  const [p, m, t, a] = await Promise.all([
    one<{ n: number; day_total: number; month_total: number }>(
      `select count(*) filter (where ${IST_DAY} = $2) n, coalesce(sum(amount) filter (where ${IST_DAY} = $2), 0) as day_total, coalesce(sum(amount), 0) as month_total
       from payments where gym_id = $1 and ${IST_DAY} >= $3 and ${IST_DAY} < $4`, [gymId, today, start, next]),
    one<{ overdue: number; soon: number; fresh: number }>(
      `select count(*) filter (where status = 'active' and due_date < $2) overdue,
              count(*) filter (where status = 'active' and due_date between $2 and $3) soon,
              count(*) filter (where joined_at = $2) fresh from members where gym_id = $1`, [gymId, today, addDays(today, 3)]),
    one<{ n: number }>("select count(*) n from trials where gym_id = $1 and (created_at at time zone 'Asia/Kolkata')::date = $2", [gymId, today]),
    getAlerts(gymId, today),
  ]);
  return { paidCount: p!.n, paidToday: p!.day_total, monthSoFar: p!.month_total, overdue: m!.overdue, soon: m!.soon, newMembers: m!.fresh, newTrials: t!.n, birthdays: a.birthdays.length };
}

const s = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function renderDaily(gym: string, today: string, d: Daily, note?: string | null): { subject: string; body: string } {
  const lines = [
    `Summary for ${gym}, ${fmtDate(today)}`,
    "",
    `Collected today: ${inr(d.paidToday)} from ${s(d.paidCount, "payment")}`,
    `Collected this month so far: ${inr(d.monthSoFar)}`,
    `Fees overdue: ${d.overdue}`,
    `Fees due in the next 3 days: ${d.soon}`,
    `New members today: ${d.newMembers}`,
    `New free trial requests today: ${d.newTrials}`,
    `Birthdays this week: ${d.birthdays}`,
  ];
  if (note) lines.push("", note);
  lines.push("", "Names are not included in this email. Open the app to see who they are.");
  return { subject: `${gym}: today's summary, ${inr(d.paidToday)} collected`, body: lines.join("\n") };
}

export async function sendDaily(g: Gym, today: string): Promise<boolean> {
  return once(g.id, "daily", today, async () => {
    const d = await dailyFigures(g.id, today);
    const note = await askClaude(
      "You write one or two plain sentences for a gym owner in India, based only on the figures given. No greetings, no emoji, no em dashes, no invented numbers. Say what needs attention first.",
      `Gym figures today: ${JSON.stringify(d)}`, 120);
    const m = renderDaily(g.name, today, d, note);
    await emailOwners(g.id, m.subject, m.body);
    if (d.overdue || d.soon) await pushOwners(g.id, { title: `${g.name}: ${s(d.overdue, "fee")} overdue`, body: `${d.soon} more fall due in the next 3 days. Collected today: ${inr(d.paidToday)}.`, url: "/gym/app/alerts" });
  });
}

// ---------- weekly report ----------

export async function sendWeekly(g: Gym, today: string): Promise<boolean> {
  return once(g.id, "weekly", today, async () => {
    const from = addDays(today, -6);
    const [pay, mem, tri, due, a] = await Promise.all([
      one<{ n: number; t: number }>(`select count(*) n, coalesce(sum(amount),0) t from payments where gym_id=$1 and ${IST_DAY} between $2 and $3`, [g.id, from, today]),
      one<{ n: number }>("select count(*) n from members where gym_id=$1 and joined_at between $2 and $3", [g.id, from, today]),
      one<{ got: number; conv: number }>("select count(*) got, count(*) filter (where status='converted') conv from trials where gym_id=$1 and (created_at at time zone 'Asia/Kolkata')::date between $2 and $3", [g.id, from, today]),
      one<{ overdue: number; next: number }>("select count(*) filter (where due_date < $2) overdue, count(*) filter (where due_date between $2 and $3) next from members where gym_id=$1 and status='active'", [g.id, today, addDays(today, 7)]),
      getAlerts(g.id, today),
    ]);
    const actions = [
      due!.overdue && `Call the ${s(due!.overdue, "member")} whose fee is overdue.`,
      due!.next && `${s(due!.next, "fee")} fall due in the next 7 days. A reminder call now saves chasing later.`,
      a.trials.length && `Follow up ${s(a.trials.length, "free trial request")} that has been waiting 2 days or more.`,
      a.birthdays.length && `${s(a.birthdays.length, "member")} ${a.birthdays.length === 1 ? "has a birthday" : "have birthdays"} this week. A quick wish keeps people coming.`,
    ].filter(Boolean) as string[];
    const body = [
      `Last 7 days at ${g.name} (${fmtDate(from)} to ${fmtDate(today)})`,
      "",
      `Collected: ${inr(pay!.t)} from ${s(pay!.n, "payment")}`,
      `New members: ${mem!.n}`,
      `Free trial requests: ${tri!.got}, of which ${tri!.conv} became members`,
      `Overdue right now: ${due!.overdue}`,
      "",
      "To do next week:",
      ...(actions.length ? actions.map((x) => `- ${x}`) : ["- Nothing urgent. Keep going."]),
    ].join("\n");
    await emailOwners(g.id, `${g.name}: your week, ${inr(pay!.t)} collected`, body);
  });
}

// ---------- yearly CSV, then 18-month clean-up ----------

type Row = { paid: string; number: string; name: string; phone: string; amount: number; method: string; months: number };

export async function paymentsCsv(gymId: string, fy: FinancialYear): Promise<{ csv: string; rows: number }> {
  const rows = await q<Row>(
    `select to_char(p.paid_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') paid, m.number, m.name, m.phone, p.amount, p.method, p.months
     from payments p join members m on m.id = p.member_id
     where p.gym_id = $1 and ${IST_DAY.replace("paid_at", "p.paid_at")} between $2 and $3 order by p.paid_at`, [gymId, fy.start, fy.end]);
  return { csv: toCsv(["Date", "Member number", "Name", "Phone", "Amount (INR)", "Method", "Months paid for"], rows.map((r) => [r.paid, r.number, r.name, r.phone, r.amount, r.method, r.months])), rows: rows.length };
}

export async function expensesCsv(gymId: string, fy: FinancialYear): Promise<{ csv: string; rows: number }> {
  const rows = await q<{ d: string; category: string; note: string | null; amount: number }>(
    "select to_char(spent_on, 'YYYY-MM-DD') d, category, note, amount from expenses where gym_id = $1 and spent_on between $2 and $3 order by spent_on", [gymId, fy.start, fy.end]);
  return { csv: toCsv(["Date", "Category", "Note", "Amount (INR)"], rows.map((r) => [r.d, r.category, r.note, r.amount])), rows: rows.length };
}

/**
 * Emails each closed financial year's payments and expenses to the owner. A year counts as archived only when the provider accepted
 * the email (or the year has none), so a gym with no working email is never cleaned up.
 */
export async function archiveYears(g: Gym, now = new Date()): Promise<string[]> {
  const first = await one<{ d: string | null }>(`select to_char(least((select min(${IST_DAY}) from payments where gym_id = $1), (select min(spent_on) from expenses where gym_id = $1)), 'YYYY-MM-DD') d`, [g.id]);
  const done = await q<{ period: string }>("select period from job_runs where gym_id = $1 and job = 'yearly-csv'", [g.id]);
  const sent: string[] = [];
  for (const fy of yearsToArchive(first?.d ?? null, done.map((r) => r.period), now)) {
    const pay = await paymentsCsv(g.id, fy), exp = await expensesCsv(g.id, fy);
    const tag = fy.label.replace(/\s/g, "-");
    const files = [{ filename: `payments-${tag}.csv`, content: pay.csv }, ...(exp.rows ? [{ filename: `expenses-${tag}.csv`, content: exp.csv }] : [])];
    const delivered = pay.rows + exp.rows === 0 || (await emailOwners(g.id, `${g.name}: payments and expenses for ${fy.label}`, `Attached are all ${pay.rows} payments${exp.rows ? ` and ${exp.rows} expenses` : ""} from ${fmtDate(fy.start)} to ${fmtDate(fy.end)}, for your records and your accountant.\n\nPayments and expenses older than 18 months are deleted from the app after this has been sent. Please save the files.`, files));
    if (!delivered) continue;
    await q("insert into job_runs (gym_id, job, period) values ($1,'yearly-csv',$2) on conflict do nothing", [g.id, fy.label]);
    sent.push(fy.label);
  }
  return sent;
}

/** Deletes payments and expenses older than 18 months whose financial year was delivered. Returns how many were removed. */
export async function cleanPayments(g: Gym, now = new Date()): Promise<number> {
  const cutoff = retentionCutoff(now);
  const archived = new Set((await q<{ period: string }>("select period from job_runs where gym_id = $1 and job = 'yearly-csv'", [g.id])).map((r) => r.period));
  if (!archived.size) return 0;
  const [old, oldExp] = await Promise.all([
    q<{ id: string; d: string }>(`select id, to_char(${IST_DAY}, 'YYYY-MM-DD') d from payments where gym_id = $1 and ${IST_DAY} < $2`, [g.id, cutoff]),
    q<{ id: string; d: string }>("select id, to_char(spent_on, 'YYYY-MM-DD') d from expenses where gym_id = $1 and spent_on < $2", [g.id, cutoff]),
  ]);
  const ids = old.filter((p) => canDeletePayment(p.d, cutoff, archived)).map((p) => p.id);
  const expIds = oldExp.filter((p) => canDeletePayment(p.d, cutoff, archived)).map((p) => p.id);
  if (ids.length) await q("delete from payments where gym_id = $1 and id = any($2::uuid[])", [g.id, ids]);
  if (expIds.length) await q("delete from expenses where gym_id = $1 and id = any($2::uuid[])", [g.id, expIds]);
  return ids.length + expIds.length;
}

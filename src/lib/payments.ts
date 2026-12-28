import "server-only";
import { q, tx } from "@/lib/db";
import { addMonthsClamped, isDuplicatePayment, isMonths, istDate, monthRange, nextDueDate, planLabel, type Months } from "@/lib/fees-logic";

export type PaymentRow = {
  id: string; member_id: string; amount: number; method: "upi" | "cash" | "manual"; months: Months; paid_at: Date;
  member_name: string; member_number: string;
};

export type RecordResult = { duplicate: boolean; nextDue: string | null };

/** Fitness Future's flow: one transaction, row lock on the member, 10 second duplicate guard, cycle-anchored next due date. */
export async function recordPayment(gymId: string, userId: string, i: { memberId: string; amount: number; method: string; months: number }): Promise<RecordResult> {
  if (!isMonths(i.months)) throw new Error("bad months");
  const months: Months = i.months;
  return tx(async (c) => {
    const m = (await c.query("select due_date, joined_at from members where gym_id = $1 and id = $2 for update", [gymId, i.memberId])).rows[0];
    if (!m) throw new Error("not found");

    const prev = (await c.query("select amount, method, paid_at from payments where member_id = $1 order by paid_at desc limit 1", [i.memberId])).rows[0];
    if (prev && isDuplicatePayment({ amount: prev.amount, method: prev.method, paidAt: prev.paid_at }, { amount: i.amount, method: i.method })) {
      return { duplicate: true, nextDue: m.due_date };
    }

    await c.query("insert into payments (gym_id, member_id, amount, method, months, created_by) values ($1,$2,$3,$4,$5,$6)", [gymId, i.memberId, i.amount, i.method, i.months, userId]);
    const next = nextDueDate({ dueDate: m.due_date, joinedAt: m.joined_at }, months);
    await c.query("update members set due_date = $2, plan = $3, last_amount = $4 where id = $1", [i.memberId, next, planLabel(months), i.amount]);
    return { duplicate: false, nextDue: next };
  });
}

/** Correction only: amount and method. The due date, plan and last amount are not touched. */
export async function updatePayment(gymId: string, id: string, amount: number, method: string): Promise<boolean> {
  return (await q("update payments set amount = $3, method = $4 where gym_id = $1 and id = $2 returning id", [gymId, id, amount, method])).length > 0;
}

/** Removes the record only. The member's due date stays as it is; staff correct it by hand if needed. */
export async function deletePayment(gymId: string, id: string): Promise<boolean> {
  return (await q("delete from payments where gym_id = $1 and id = $2 returning id", [gymId, id])).length > 0;
}

const COLS = "p.id, p.member_id, p.amount, p.method, p.months, p.paid_at, m.name member_name, m.number member_number";

export const listPayments = (gymId: string, limit = 100) =>
  q<PaymentRow>(`select ${COLS} from payments p join members m on m.id = p.member_id where p.gym_id = $1 order by p.paid_at desc limit ${limit}`, [gymId]);

export const listMemberPayments = (gymId: string, memberId: string) =>
  q<PaymentRow>(`select ${COLS} from payments p join members m on m.id = p.member_id where p.gym_id = $1 and p.member_id = $2 order by p.paid_at desc`, [gymId, memberId]);

const IST_DAY = "(paid_at at time zone 'Asia/Kolkata')::date";

export async function revenueThisMonth(gymId: string, today = istDate()): Promise<number> {
  const { start, next } = monthRange(today);
  const r = await q<{ t: number }>(`select coalesce(sum(amount), 0) t from payments where gym_id = $1 and ${IST_DAY} >= $2 and ${IST_DAY} < $3`, [gymId, start, next]);
  return r[0].t;
}

export type MonthTotal = { key: string; label: string; total: number };
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Last 12 months including this one, oldest first, zeros filled in. */
export async function revenueLast12(gymId: string, today = istDate()): Promise<{ total: number; months: MonthTotal[] }> {
  const first = addMonthsClamped(monthRange(today).start, -11);
  const rows = await q<{ k: string; t: number }>(
    `select to_char(paid_at at time zone 'Asia/Kolkata', 'YYYY-MM') k, sum(amount) t from payments where gym_id = $1 and ${IST_DAY} >= $2 group by 1`,
    [gymId, first],
  );
  const by = new Map(rows.map((r) => [r.k, r.t]));
  const months: MonthTotal[] = [];
  for (let i = 0; i < 12; i++) {
    const d = addMonthsClamped(first, i);
    const key = d.slice(0, 7);
    months.push({ key, label: `${MONTH[Number(d.slice(5, 7)) - 1]} ${d.slice(2, 4)}`, total: by.get(key) ?? 0 });
  }
  return { total: months.reduce((s, m) => s + m.total, 0), months };
}

import "server-only";
import { q } from "@/lib/db";
import { addMonthsClamped, istDate, monthRange } from "@/lib/fees-logic";
import { revenueLast12, type MonthTotal } from "@/lib/payments";

export { CATEGORIES } from "@/lib/expense-categories";

export type Expense = { id: string; spent_on: string; category: string; note: string | null; amount: number };

export const listExpenses = (gymId: string, start: string, next: string) =>
  q<Expense>("select id, spent_on, category, note, amount from expenses where gym_id = $1 and spent_on >= $2 and spent_on < $3 order by spent_on desc, amount desc", [gymId, start, next]);

export async function expensesTotal(gymId: string, start: string, next: string): Promise<number> {
  return (await q<{ t: number }>("select coalesce(sum(amount), 0) t from expenses where gym_id = $1 and spent_on >= $2 and spent_on < $3", [gymId, start, next]))[0].t;
}

export type ProfitMonth = MonthTotal & { spent: number; profit: number };

/** Last 12 months, oldest first: collected, spent, and what is left. */
export async function profitLast12(gymId: string, today = istDate()): Promise<{ months: ProfitMonth[]; collected: number; spent: number }> {
  const rev = await revenueLast12(gymId, today);
  const first = addMonthsClamped(monthRange(today).start, -11);
  const rows = await q<{ k: string; t: number }>("select to_char(spent_on, 'YYYY-MM') k, sum(amount) t from expenses where gym_id = $1 and spent_on >= $2 group by 1", [gymId, first]);
  const by = new Map(rows.map((r) => [r.k, r.t]));
  const months = rev.months.map((m) => ({ ...m, spent: by.get(m.key) ?? 0, profit: m.total - (by.get(m.key) ?? 0) }));
  return { months, collected: rev.total, spent: months.reduce((s, m) => s + m.spent, 0) };
}

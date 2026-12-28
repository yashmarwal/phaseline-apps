import Link from "next/link";
import { requireOwner } from "@/lib/session";
import { addMonthsClamped, istDate, monthRange } from "@/lib/fees-logic";
import { expensesTotal, listExpenses } from "@/lib/expenses";
import { q } from "@/lib/db";
import { fmtDate, inr } from "@/lib/format";
import ExpenseForm from "./ExpenseForm";
import { deleteExpense } from "./actions";

export const metadata = { title: "Expenses" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default async function Expenses({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const s = await requireOwner({ view: true });
  const today = istDate();
  const { m } = await searchParams;
  const day = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && `${m}-01` <= today ? `${m}-01` : today;
  const { start, next } = monthRange(day);
  const collectedRows = await q<{ t: number }>("select coalesce(sum(amount), 0) t from payments where gym_id = $1 and (paid_at at time zone 'Asia/Kolkata')::date >= $2 and (paid_at at time zone 'Asia/Kolkata')::date < $3", [s.gym.id, start, next]);
  const [rows, spent] = await Promise.all([listExpenses(s.gym.id, start, next), expensesTotal(s.gym.id, start, next)]);
  const collected = collectedRows[0].t;
  const profit = collected - spent;
  const prev = addMonthsClamped(start, -1).slice(0, 7);
  const after = next.slice(0, 7);
  const label = `${MONTHS[Number(start.slice(5, 7)) - 1]} ${start.slice(0, 4)}`;

  return (
    <div className="max-w-4xl space-y-6">
      <div><h1 className="h1">Expenses</h1><p className="muted">What the gym spent, against what it collected. Only you can see this page.</p></div>
      <div data-write><ExpenseForm today={today} /></div>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{label}</h2>
        <div className="flex gap-2">
          <Link prefetch={false} href={`?m=${prev}`} className="btn btn-sm" aria-label="Previous month">Earlier</Link>
          {next <= today ? <Link prefetch={false} href={`?m=${after}`} className="btn btn-sm" aria-label="Next month">Later</Link> : null}
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        <div className="card p-4"><dt className="muted">Collected</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{inr(collected)}</dd></div>
        <div className="card p-4"><dt className="muted">Spent</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{inr(spent)}</dd></div>
        <div className="card p-4"><dt className="muted">{profit >= 0 ? "Left over" : "Short by"}</dt><dd className={`mt-1 text-xl font-semibold tabular-nums ${profit < 0 ? "text-bad" : "text-good"}`}>{inr(Math.abs(profit))}</dd></div>
      </dl>

      {rows.length === 0 ? (
        <p className="card muted p-4">No expenses in {label}. Add rent, salaries and bills above to see what is left over.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {rows.map((e) => (
            <li key={e.id} className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1"><p className="font-medium [overflow-wrap:anywhere]">{e.category}{e.note && <span className="muted font-normal"> · {e.note}</span>}</p><p className="muted">{fmtDate(e.spent_on)}</p></div>
              <p className="font-semibold tabular-nums">{inr(e.amount)}</p>
              <form action={deleteExpense} data-write><input type="hidden" name="id" value={e.id} /><button className="btn btn-sm" aria-label={`Delete ${e.category} expense of ${inr(e.amount)}`}>Delete</button></form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import { requireOwner } from "@/lib/session";
import { financialYearOf, istDate } from "@/lib/fees-logic";
import { profitLast12 } from "@/lib/expenses";
import { inr } from "@/lib/format";

export const metadata = { title: "Reports" };

export default async function Reports() {
  const s = await requireOwner({ view: true });
  const today = istDate();
  const fy = financialYearOf(today);
  const { months, collected, spent } = await profitLast12(s.gym.id, today);
  const left = collected - spent;
  return (
    <div className="max-w-4xl space-y-8">
      <div><h1 className="h1">Reports</h1><p className="muted">The last 12 months, and your data as spreadsheets. Only you can see this page.</p></div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Collected against spent</h2>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <caption className="sr-only">Money collected, money spent and what was left, for each of the last 12 months</caption>
            <thead><tr className="border-b border-line text-left text-mute"><th scope="col" className="p-3 font-medium">Month</th><th scope="col" className="p-3 text-right font-medium">Collected</th><th scope="col" className="p-3 text-right font-medium">Spent</th><th scope="col" className="p-3 text-right font-medium">Left over</th></tr></thead>
            <tbody className="divide-y divide-line">
              {[...months].reverse().map((m) => (
                <tr key={m.key}><th scope="row" className="p-3 text-left font-normal">{new Date(`${m.key}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })}</th><td className="p-3 text-right">{inr(m.total)}</td><td className="p-3 text-right">{inr(m.spent)}</td><td className={`p-3 text-right ${m.profit < 0 ? "text-bad" : ""}`}>{m.profit < 0 ? "-" : ""}{inr(Math.abs(m.profit))}</td></tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t border-line font-semibold"><th scope="row" className="p-3 text-left">12 months</th><td className="p-3 text-right">{inr(collected)}</td><td className="p-3 text-right">{inr(spent)}</td><td className={`p-3 text-right ${left < 0 ? "text-bad" : ""}`}>{left < 0 ? "-" : ""}{inr(Math.abs(left))}</td></tr></tfoot>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Download as a spreadsheet</h2>
        <div className="card space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-medium">All members</p><p className="muted">Names, phones, plans, due dates and notes. Opens in Excel or Google Sheets.</p></div>
            <a className="btn" href="/gym/app/export/members" download>Download members</a>
          </div>
          <form action="/gym/app/export/payments" className="flex flex-wrap items-end gap-3 border-t border-line pt-5">
            <div className="min-w-48 flex-1"><p className="font-medium">Payments</p><p className="muted">Pick the dates. Starts from this financial year ({fy.label}).</p></div>
            <div><label className="label" htmlFor="from">From</label><input id="from" name="from" type="date" max={today} defaultValue={fy.start} className="input" /></div>
            <div><label className="label" htmlFor="to">To</label><input id="to" name="to" type="date" max={today} defaultValue={today} className="input" /></div>
            <button className="btn">Download payments</button>
          </form>
        </div>
        <p className="muted">Payments older than 18 months are removed from the app after their yearly file has been emailed to you. Keep those emails.</p>
      </section>
    </div>
  );
}

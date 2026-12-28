import Link from "next/link";
import Icon from "@/components/Icon";
import MemberPicker from "@/components/MemberPicker";
import PaymentList from "@/components/PaymentList";
import MonthBars from "@/components/MonthBars";
import { requireSession } from "@/lib/session";
import { listPayments, revenueLast12, revenueThisMonth } from "@/lib/payments";
import { inr } from "@/lib/format";

export const metadata = { title: "Payments" };

export default async function Payments({ searchParams }: { searchParams: Promise<{ n?: string; pick?: string }> }) {
  const s = await requireSession({ view: true });
  const owner = s.user.role === "owner";
  const sp = await searchParams;
  const limit = Math.min(500, Math.max(50, Number(sp.n) || 50));
  const [all, month, year] = await Promise.all([listPayments(s.gym.id, limit + 1), owner ? revenueThisMonth(s.gym.id) : 0, owner ? revenueLast12(s.gym.id) : null]);
  const rows = all.slice(0, limit);
  const more = all.length > limit;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3"><h1 className="h1">Payments</h1><span className="flex items-center gap-2">{owner && <a href="/gym/app/export/payments" download className="btn" aria-label="Export CSV" title="Export CSV"><Icon name="download" size={18} /><span className="hidden sm:inline">Export CSV</span></a>}<MemberPicker defaultOpen={sp.pick === "1"} /></span></div>

      {owner && year && (
        <section className="mb-6 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" aria-label="Revenue">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <div className="card p-4"><p className="muted">Collected this month</p><p className="mt-1 text-2xl font-semibold tabular-nums">{inr(month)}</p></div>
            <div className="card p-4"><p className="muted">Last 12 months</p><p className="mt-1 text-2xl font-semibold tabular-nums">{inr(year.total)}</p></div>
          </div>
          <div className="card p-4">
            <h2 className="mb-3 text-sm font-medium text-mute">Money collected each month</h2>
            <MonthBars months={year.months} />
          </div>
        </section>
      )}

      {rows.length === 0 ? (
        <div className="card p-8 text-center"><p className="font-medium">No payments recorded yet.</p><p className="muted mt-1">Use Record payment when a member pays. Their next due date is worked out for you.</p></div>
      ) : (
        <PaymentList rows={rows} owner={owner && s.gym.billing.access} />
      )}
      {more && (
        <p className="mt-3 flex flex-wrap items-center gap-3">
          <span className="muted">Showing the latest {rows.length} payments.</span>
          {limit < 500 ? <Link prefetch={false} href={`?n=${limit + 50}`} replace scroll={false} className="btn btn-sm">Show 50 more</Link> : <span className="muted">Download the payments sheet from Reports for older ones.</span>}
        </p>
      )}
      {!owner && <p className="muted mt-3">Only the owner can see totals or correct a payment.</p>}
    </div>
  );
}

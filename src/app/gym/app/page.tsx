import Link from "next/link";
import AlertRow from "@/components/AlertRow";
import DailyPopup from "@/components/DailyPopup";
import MonthBars from "@/components/MonthBars";
import { requireSession } from "@/lib/session";
import { getAlerts, memberCounts } from "@/lib/alerts";
import { revenueLast12, revenueThisMonth } from "@/lib/payments";
import { daysBetween, istDate } from "@/lib/fees-logic";
import { inr } from "@/lib/format";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const s = await requireSession({ view: true });
  const owner = s.user.role === "owner";
  const today = istDate();
  const [a, counts, month, year] = await Promise.all([
    getAlerts(s.gym.id, today),
    memberCounts(s.gym.id, today),
    owner ? revenueThisMonth(s.gym.id, today) : 0,
    owner ? revenueLast12(s.gym.id, today) : null,
  ]);

  const tiles = [
    { label: "Overdue fees", count: a.totals.overdue, href: "/gym/app/alerts#overdue", tone: a.totals.overdue ? "text-bad" : "" },
    { label: "Due in 3 days", count: a.totals.soon, href: "/gym/app/alerts#soon", tone: a.totals.soon ? "text-warn" : "" },
    { label: "Birthdays this week", count: a.birthdays.length, href: "/gym/app/alerts#birthdays", tone: "" },
    { label: "Trials not followed up", count: a.totals.trials, href: "/gym/app/alerts#trials", tone: a.totals.trials ? "text-warn" : "" },
  ];

  return (
    <div className="space-y-6">
      <DailyPopup gymId={s.gym.id} date={today} items={tiles.map((t) => ({ label: t.label, count: t.count, href: t.href }))} />
      <div>
        <h1 className="h1">Today</h1>
        <p className="muted">{s.gym.name}</p>
      </div>

      {counts.active === 0 && (
        <section className="card flex flex-wrap items-center justify-between gap-3 p-4" aria-label="Get started">
          <p><span className="font-semibold">No members yet.</span> <span className="text-mute">Add your first member with a photo, then record the first payment.</span></p>
          <Link prefetch={false} data-write href="/gym/app/members/new" className="btn btn-primary">Add your first member</Link>
        </section>
      )}

      <section aria-label="Needs attention" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link prefetch={false} key={t.label} href={t.href} className="card block p-4 hover:bg-canvas">
            <span className={`block text-3xl font-semibold tabular-nums ${t.tone}`}>{t.count}</span>
            <span className="muted">{t.label}</span>
          </Link>
        ))}
      </section>

      <section aria-label="Numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {owner && <div className="card col-span-2 p-4 lg:col-span-1"><p className="muted">Collected this month</p><p className="mt-1 text-2xl font-semibold tabular-nums">{inr(month)}</p></div>}
        <div className="card p-4"><p className="muted">Active members</p><p className="mt-1 text-2xl font-semibold tabular-nums">{counts.active}</p></div>
        <div className="card p-4"><p className="muted">Joined this month</p><p className="mt-1 text-2xl font-semibold tabular-nums">{counts.newThisMonth}</p></div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <div className="mb-2 flex items-baseline justify-between"><h2 className="font-semibold">Chase these first</h2><Link prefetch={false} href="/gym/app/alerts#overdue" className="muted min-w-11 text-right underline underline-offset-4">See all</Link></div>
          {a.overdue.length === 0 ? (
            <p className="card muted p-4">Nobody is overdue. When a due date passes, the member shows up here.</p>
          ) : (
            <ul className="card divide-y divide-line">
              {a.overdue.slice(0, 5).map((m) => (
                <AlertRow key={m.id} id={m.id} v={m.photo_v} name={m.name} number={m.number} phone={m.phone} detail={<span className="text-bad">Overdue {daysBetween(m.due_date!, today)} days{m.last_amount ? ` · ${inr(m.last_amount)}` : ""}</span>} />
              ))}
            </ul>
          )}
        </div>
        {owner && year && (
          <div>
            <h2 className="mb-2 font-semibold">Money collected each month</h2>
            <div className="card p-4"><MonthBars months={year.months} /><p className="muted mt-3">Last 12 months: <span className="font-medium text-ink">{inr(year.total)}</span></p></div>
          </div>
        )}
      </section>
    </div>
  );
}

import Link from "next/link";
import AlertRow from "@/components/AlertRow";
import DeleteMember from "@/components/DeleteMember";
import { keepMember } from "../members/actions";
import { requireSession } from "@/lib/session";
import { getAlerts } from "@/lib/alerts";
import { daysBetween, istDate } from "@/lib/fees-logic";
import { fmtDate, inr } from "@/lib/format";

export const metadata = { title: "Alerts" };

function Section({ id, title, hint, count, shown = count, children }: { id: string; title: string; hint: string; count: number; shown?: number; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <div className="mb-2 flex items-baseline gap-2"><h2 className="font-semibold">{title}</h2><span className="chip">{count}</span></div>
      {count === 0 ? <p className="card muted p-4">{hint}</p> : <ul className="card divide-y divide-line">{children}</ul>}
      {shown < count && <p className="muted mt-2">Showing the first {shown} of {count}. Pay or update these and the rest will appear.</p>}
    </section>
  );
}

export default async function Alerts({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const s = await requireSession({ view: true });
  const today = istDate();
  const a = await getAlerts(s.gym.id, today);
  const sel = (await searchParams).show;
  const show = ["overdue", "soon", "birthdays", "trials", "stale"].includes(sel ?? "") ? sel! : "all";
  const pills = [["all", "All", a.totals.overdue + a.totals.soon + a.birthdays.length + a.totals.trials], ["overdue", "Fee overdue", a.totals.overdue], ["soon", "Due soon", a.totals.soon], ["birthdays", "Birthdays", a.birthdays.length], ["trials", "Trials", a.totals.trials], ...(a.totals.stale ? ([["stale", "Unpaid 3 months+", a.totals.stale]] as const) : [])] as const;
  const on = (id: string) => show === "all" || show === id;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

  return (
    <div className="max-w-3xl space-y-8">
      <div><h1 className="h1">Alerts</h1><p className="muted">These are for you only. Members are never messaged by this app, so call or message them yourself.</p></div>

      <nav aria-label="Filter alerts" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
        {pills.map(([id, label, n]) => (
          <Link prefetch={false} key={id} href={id === "all" ? "?" : `?show=${id}`} replace scroll={false} aria-current={show === id ? "true" : undefined}
            className="btn btn-sm shrink-0 aria-[current=true]:border-accent aria-[current=true]:bg-accent aria-[current=true]:text-accent-ink">{label}<span className="tabular-nums opacity-80">{n}</span></Link>
        ))}
      </nav>

      {on("overdue") && <Section id="overdue" title="Fee overdue" count={a.totals.overdue} shown={a.overdue.length} hint="Nobody is overdue.">
        {a.overdue.map((m) => <AlertRow key={m.id} id={m.id} v={m.photo_v} name={m.name} number={m.number} phone={m.phone} remind detail={<span className="text-bad">Overdue {plural(daysBetween(m.due_date!, today), "day")} · was due {fmtDate(m.due_date)}{m.last_amount ? ` · last paid ${inr(m.last_amount)}` : ""}</span>} />)}
      </Section>}

      {on("soon") && <Section id="soon" title="Due in the next 3 days" count={a.totals.soon} shown={a.soon.length} hint="Nobody is due in the next 3 days.">
        {a.soon.map((m) => { const d = daysBetween(today, m.due_date!); return <AlertRow key={m.id} id={m.id} v={m.photo_v} name={m.name} number={m.number} phone={m.phone} remind detail={<span className="text-warn">{d === 0 ? "Due today" : `Due in ${plural(d, "day")}`} · {fmtDate(m.due_date)}</span>} />; })}
      </Section>}

      {on("birthdays") && <Section id="birthdays" title="Birthdays this week" count={a.birthdays.length} hint="No birthdays in the next 7 days.">
        {a.birthdays.map((m) => <AlertRow key={m.id} pay={false} id={m.id} v={m.photo_v} name={m.name} number={m.number} phone={m.phone} detail={`${m.in === 0 ? "Today" : m.in === 1 ? "Tomorrow" : `In ${m.in} days`}, turning ${m.turning}`} />)}
      </Section>}

      {on("trials") && <Section id="trials" title="Trials not followed up" count={a.totals.trials} shown={a.trials.length} hint="Free trial requests that are 2 or more days old and still waiting. Turn each into a member, or remove it, to clear it here.">
        {a.trials.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-3 p-3">
            <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{t.name}</span><span className="block text-sm text-mute">{t.phone} · {t.shift} shift · asked on {fmtDate(t.created_at)}</span></span>
            <span className="flex gap-2"><a href={`tel:+91${t.phone}`} className="btn btn-sm">Call</a><a href={`https://wa.me/91${t.phone}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm">WhatsApp</a><Link prefetch={false} href="/gym/app/trials" className="btn btn-sm">Open trials</Link></span>
          </li>
        ))}
      </Section>}
      {on("stale") && a.totals.stale > 0 && <Section id="stale" title="Unpaid for 3 months or more" count={a.totals.stale} shown={a.stale.length} hint="">
        {a.stale.map((m) => (
          <li key={m.id} className="space-y-2 p-3">
            <ul className="-m-3"><AlertRow id={m.id} v={m.photo_v} name={m.name} number={m.number} phone={m.phone} remind detail={<span className="text-bad">{m.due_date ? `Unpaid since ${fmtDate(m.due_date)}` : "Never paid"}</span>} /></ul>
            {s.user.role === "owner" && (
              <div data-write className="flex flex-wrap items-start gap-2">
                <form action={keepMember}><input type="hidden" name="id" value={m.id} /><button className="btn btn-sm">Keep for now</button></form>
                <DeleteMember id={m.id} name={m.name} back="alerts" />
                <span className="muted self-center text-sm">Keep hides this for 3 months. Delete also deletes their payments.</span>
              </div>
            )}
          </li>
        ))}
      </Section>}
    </div>
  );
}

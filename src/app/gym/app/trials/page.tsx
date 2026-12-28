import Link from "next/link";
import { q } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { fmtDate } from "@/lib/format";
import { istDate } from "@/lib/fees-logic";
import { trialDaysLeft, trialStage } from "@/lib/lifecycle-logic";
import { trialUrl } from "@/lib/gym-host";
import CopyLink from "./CopyLink";
import { keepTrial, removeTrial } from "./actions";

export const metadata = { title: "Trials" };

type T = { id: string; name: string; phone: string; email: string | null; shift: string; status: string; created: string; member_id: string | null; kept: boolean };

export default async function Trials() {
  const s = await requireSession({ view: true });
  const rows = await q<T>("select id, name, phone, email, shift, status, member_id, kept, to_char(created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') created from trials where gym_id = $1 and (status <> 'converted' or id in (select id from trials where gym_id = $1 and status = 'converted' order by created_at desc limit 100)) order by status, created_at desc", [s.gym.id]);
  const open = rows.filter((r) => r.status === "new");
  const done = rows.filter((r) => r.status === "converted");
  const today = istDate();

  return (
    <div className="max-w-3xl space-y-6">
      <div><h1 className="h1">Free trials</h1><p className="muted">People who asked for a free trial. You get an email for each one. Call them, then turn them into members.</p></div>
      <CopyLink path={`/gym/t/${s.gym.slug}`} url={trialUrl(s.gym.slug)} />

      <section className="space-y-2">
        <div className="flex items-baseline gap-2"><h2 className="font-semibold">Waiting for you</h2><span className="chip">{open.length}</span></div>
        {open.length === 0 ? (
          <p className="card muted p-4">No new requests. Share the link above on Instagram, WhatsApp or at the front desk.</p>
        ) : (
          <ul className="card divide-y divide-line">
            {open.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium">{t.name}</p>
                  <p className="muted">{t.phone} · {t.shift}{t.email ? ` · ${t.email}` : ""} · asked {t.created === today ? "today" : fmtDate(t.created)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:+91${t.phone}`} className="btn btn-sm">Call</a>
                  <a href={`https://wa.me/91${t.phone}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm">WhatsApp</a>
                  <Link prefetch={false} data-write href={`/gym/app/members/new?trial=${t.id}`} className="btn btn-sm btn-primary">Make member</Link>
                  <form data-write action={removeTrial}><input type="hidden" name="id" value={t.id} /><button className="btn btn-sm" aria-label={`Remove request from ${t.name}`}>Remove</button></form>
                </div>
                {s.user.role === "owner" && trialStage({ status: t.status, kept: t.kept, created: t.created, converted: null }, today) === "ask" && (
                  <div data-write className="flex basis-full flex-wrap items-center gap-2 rounded-lg border border-line bg-canvas p-3 text-sm">
                    <p className="min-w-0 flex-1 basis-56">This request is over a month old. Delete it, or keep it? If you do nothing it is deleted in {trialDaysLeft(t.created, today)} days.</p>
                    <form action={keepTrial}><input type="hidden" name="id" value={t.id} /><button className="btn btn-sm">Keep it</button></form>
                    <form action={removeTrial}><input type="hidden" name="id" value={t.id} /><button className="btn btn-sm btn-danger">Delete it</button></form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {done.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-baseline gap-2"><h2 className="font-semibold">Became members</h2><span className="chip">{done.length}</span></div>
          <ul className="card divide-y divide-line">
            {done.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 p-4">
                <span>{t.name}<span className="muted"> · {t.phone}</span></span>
                {t.member_id && <Link prefetch={false} href={`/gym/app/members/${t.member_id}`} className="muted underline underline-offset-4">Open member</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

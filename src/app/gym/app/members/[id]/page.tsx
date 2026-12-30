import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar, ContactButtons, DueBadge } from "@/components/MemberBits";
import { requireSession } from "@/lib/session";
import { getMember } from "@/lib/members";
import { istDate } from "@/lib/fees-logic";
import { fmtDate, inr } from "@/lib/format";
import { owes } from "@/lib/whatsapp";
import DeleteMember from "@/components/DeleteMember";
import PaymentDialog from "@/components/PaymentDialog";
import PaymentList from "@/components/PaymentList";
import { listMemberPayments } from "@/lib/payments";
import { setMemberStatus } from "../actions";

export async function generateMetadata() {
  return { title: "Member" };
}

export default async function MemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pay?: string }> }) {
  const s = await requireSession({ view: true });
  const m = await getMember(s.gym.id, (await params).id);
  if (!m) notFound();
  const today = istDate();
  const payments = await listMemberPayments(s.gym.id, m.id);
  const { pay } = await searchParams;
  const rows: [string, string][] = [
    ["Mobile", m.phone], ["Email", m.email ?? "-"], ["Date of birth", fmtDate(m.dob)], ["Joined", fmtDate(m.joined_at)],
    ["Plan", m.plan ?? "-"], ["Last amount paid", inr(m.last_amount)], ["Next due date", fmtDate(m.due_date)], ["Address", m.address ?? "-"],
  ];

  return (
    <div className="max-w-3xl">
      <Link prefetch={false} href="/gym/app/members" className="muted underline underline-offset-4">Members</Link>

      <section className="card mt-3 flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
        <Avatar id={m.id} v={m.photo_v} name={m.name} size={88} />
        <div className="min-w-0 flex-1">
          <h1 className="h1 truncate">{m.name}</h1>
          <p className="muted mb-2">{m.number}</p>
          <DueBadge due={m.due_date} status={m.status} today={today} />
        </div>
        <div className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
          <span data-write className="contents"><PaymentDialog member={m} planMonths={s.gym.planMonths} planPrices={s.gym.planPrices} today={today} defaultOpen={pay === "1"} /></span>
          <ContactButtons phone={m.phone} name={m.name} remindId={owes(m, today) ? m.id : null} />
          <Link prefetch={false} href={`/gym/app/members/${m.id}/edit`} className="btn btn-sm">Edit</Link>
        </div>
      </section>

      <section className="card mt-4 p-4">
        <h2 className="mb-3 font-semibold">Details</h2>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([k, v]) => (<div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="break-words">{v}</dd></div>))}
        </dl>
        {m.notes && <><h3 className="mb-1 mt-4 text-xs text-mute">Staff notes</h3><p className="whitespace-pre-wrap">{m.notes}</p></>}
      </section>

      <section className="mt-4">
        <h2 className="mb-2 font-semibold">Payments</h2>
        {payments.length ? <PaymentList rows={payments} owner={s.user.role === "owner"} showMember={false} /> : <p className="card muted p-4">No payments recorded yet. Record the first one to start the due date.</p>}
      </section>

      <section data-write className="mt-6 flex flex-wrap gap-2">
        {(["active", "paused", "left"] as const).filter((x) => x !== m.status).map((x) => (
          <form key={x} action={setMemberStatus}>
            <input type="hidden" name="id" value={m.id} /><input type="hidden" name="status" value={x} />
            <button className="btn btn-sm">{x === "active" ? "Mark active" : x === "paused" ? "Pause membership" : "Mark as left"}</button>
          </form>
        ))}
      </section>

      {s.user.role === "owner" && (
        <section data-write className="mt-6 border-t border-line pt-4">
          <h2 className="mb-2 text-sm font-semibold">Delete this member</h2>
          <p className="muted mb-2">Removes {m.name} and all their payments for good. If they only stopped coming, use Mark as left instead.</p>
          <DeleteMember id={m.id} name={m.name} payments={{ count: payments.length, total: payments.reduce((a, p) => a + p.amount, 0) }} />
        </section>
      )}
    </div>
  );
}

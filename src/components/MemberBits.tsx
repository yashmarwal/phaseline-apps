import { daysBetween, isDueSoon, isOverdue } from "@/lib/fees-logic";
import { fmtDate, initials } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";

export function Avatar({ id, v, name, size = 44 }: { id: string; v: number; name: string; size?: number }) {
  return (
    <span className="relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-canvas text-sm font-semibold text-mute" style={{ width: size, height: size }}>
      {initials(name)}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/gym/app/photo/${id}?s=t&v=${v}`} alt="" loading="lazy" decoding="async" width={size} height={size} className="absolute inset-0 size-full object-cover" />
    </span>
  );
}

export function DueBadge({ due, status, today }: { due: string | null; status: string; today: string }) {
  if (status !== "active") return <span className="chip capitalize">{status}</span>;
  if (!due) return <span className="chip border-warn/50 text-warn">No payment yet</span>;
  if (isOverdue(due, today)) {
    const d = daysBetween(due, today);
    return <span className="chip border-bad/50 text-bad">Overdue {d} {d === 1 ? "day" : "days"}</span>;
  }
  if (isDueSoon(due, today)) {
    const d = daysBetween(today, due);
    return <span className="chip border-warn/50 text-warn">{d === 0 ? "Due today" : `Due in ${d} ${d === 1 ? "day" : "days"}`}</span>;
  }
  return <span className="chip border-good/40 text-good">Paid till {fmtDate(due)}</span>;
}

/** `remindId`: this member owes a fee, so WhatsApp opens with the reminder already typed (built on the server, so lists stay small). */
export function ContactButtons({ phone, name, remindId }: { phone: string; name: string; remindId?: string | null }) {
  return (
    <span className="flex gap-2">
      <a href={`tel:+91${phone}`} className="btn btn-sm" aria-label={`Call ${name}`}>Call</a>
      <a href={remindId ? `/gym/app/members/${remindId}/remind` : waLink(phone)} target="_blank" rel="noopener noreferrer" className="btn btn-sm" aria-label={`WhatsApp ${name}`}>WhatsApp</a>
    </span>
  );
}

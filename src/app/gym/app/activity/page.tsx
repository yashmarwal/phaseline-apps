import { q } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { inr } from "@/lib/format";

export const metadata = { title: "Activity" };

type Row = { id: string; action: string; details: Record<string, any> | null; at: string; who: string | null };

const METHOD: Record<string, string> = { upi: "UPI", cash: "cash", manual: "other" };
function sentence(a: string, d: Record<string, any> = {}): string {
  const m = d.member ?? [d.number, d.name].filter(Boolean).join(" ");
  switch (a) {
    case "member.create": return `added member ${d.name ?? ""}`;
    case "member.update": return `edited member ${m}`;
    case "member.status": return `marked ${m} as ${d.status}`;
    case "payment.record": return `recorded ${inr(d.amount)} (${METHOD[d.method] ?? d.method}, ${d.months} ${d.months === 1 ? "month" : "months"}) for ${m}`;
    case "payment.update": return `changed a payment of ${m} to ${inr(d.amount)} (${METHOD[d.method] ?? d.method})`;
    case "payment.delete": return `deleted a payment of ${inr(d.amount)} for ${m}`;
    case "settings.update": return "changed the gym settings";
    case "trial.remove": return "removed a free trial request";
    case "expense.add": return `added an expense: ${d.category} ${inr(d.amount)}`;
    case "expense.delete": return `deleted an expense: ${d.category} ${inr(d.amount)}`;
    case "export.members": return "downloaded the members spreadsheet";
    case "export.payments": return `downloaded payments from ${d.from} to ${d.to}`;
    case "staff.add": return `added front desk login ${d.name}`;
    case "staff.remove": return `removed front desk login ${d.name}`;
    case "staff.password": return `changed the password of ${d.name}`;
    case "ai.ask": return `asked Spotter AI (${d.input ?? 0} tokens in, ${d.output ?? 0} out${d.cached ? `, ${d.cached} read from the saved copy` : ""})`;
    case "billing.start": return "opened the subscription payment";
    case "billing.paid": return "subscribed to Spotter OS";
    case "billing.cancel": return "cancelled the subscription";
    default: return a;
  }
}

const when = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso));

export default async function Activity() {
  const s = await requireOwner({ view: true });
  const rows = await q<Row>(
    "select a.id, a.action, a.details, a.created_at at, u.name who from audit_log a left join users u on u.id = a.user_id where a.gym_id = $1 order by a.created_at desc, a.id desc limit 200", [s.gym.id]);
  return (
    <div className="max-w-3xl space-y-4">
      <div><h1 className="h1">Activity</h1><p className="muted">The last 200 changes made in the app, newest first.</p></div>
      {rows.length === 0 ? (
        <p className="card muted p-4">Nothing yet. Adding a member or recording a payment will show up here.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-4">
              <p className="min-w-0 [overflow-wrap:anywhere]"><span className="font-medium">{r.who ?? "Removed staff"}</span> {sentence(r.action, r.details ?? {})}</p>
              <time className="muted whitespace-nowrap" dateTime={new Date(r.at).toISOString()}>{when(r.at)}</time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

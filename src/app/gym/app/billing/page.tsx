import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { notifyChange, planInfo, syncSubscription } from "@/lib/billing";
import { canSubscribe } from "@/lib/billing-logic";
import { one } from "@/lib/db";
import { inr } from "@/lib/format";
import { billingOn } from "@/lib/razorpay";
import { requireSession } from "@/lib/session";
import { BrowserHandoff, CancelButton, SubscribeButton } from "./BillingButtons";

export const metadata = { title: "Billing" };

const WORDS: Record<string, string> = { halted: "stopped because payments kept failing", cancelled: "cancelled", expired: "expired", completed: "finished", paused: "paused", creating: "being set up", created: "not paid yet" };
const date = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" }).format(d);

export default async function Billing() {
  const s = await requireSession({ allowLocked: true });
  if (!billingOn()) redirect("/gym/app");
  const owner = s.user.role === "owner";
  const b = s.gym.billing;
  const g = await one<{ rz_short_url: string | null; rz_paid_count: number; rz_subscription_id: string | null; stale: boolean }>(
    "select rz_short_url, rz_paid_count, rz_subscription_id, (rz_synced_at is null or rz_synced_at < now() - interval '30 seconds') stale from gyms where id = $1", [s.gym.id]);

  // Cancelled or changed on Razorpay's side (its dashboard sends no message for some changes)? Ask Razorpay, and reload if the answer differs.
  let changed = false;
  if (owner && g?.rz_subscription_id && g.stale && ["active", "pending", "authenticated", "created"].includes(b.status)) {
    try {
      const r = await syncSubscription(g.rz_subscription_id);
      after(() => notifyChange(r));
      changed = !!r && (r.status !== b.status || r.ending !== b.ending || r.end?.getTime() !== b.end?.getTime());
    } catch (e) { console.error("[billing] page check failed", e); }
  }
  if (changed) redirect("/gym/app/billing");
  const plan = owner ? await planInfo() : null;
  const price = plan ? `${inr(plan.amount)} a ${plan.every}` : null;
  const running = (b.status === "active" && !b.ending) || b.status === "pending";
  const stopping = (b.status === "cancelled" || (b.status === "active" && b.ending)) && b.access && !!b.end; // cancelled, works until the paid period ends
  const subscribable = canSubscribe(b.status, b.end, new Date(), b.ending);

  if (!owner) {
    return (
      <div className="max-w-xl space-y-3">
        <h1 className="h1">Billing</h1>
        <p className="card p-4">{b.access ? "Only the owner can see billing." : "This gym's subscription is not active. Ask the owner to open Billing and subscribe."}</p>
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-5">
      <div><h1 className="h1">Billing</h1><p className="muted">Your Spotter OS subscription. It is paid by autopay, so you never have to remember to pay.</p></div>

      {!b.access && (
        <p role="status" className="card border-bad/40 p-4">
          {b.status === "none" ? "Subscribe to start using the app." : "Your subscription is not active, so the app is paused. Your members and payments are safe."}
          {" "}You can <Link href="/gym/app/export/members" prefetch={false} className="underline underline-offset-4">download your members</Link> at any time.
        </p>
      )}

      {running && (
        <section className="card space-y-3 p-4" aria-label="Subscription">
          <p className="text-lg font-semibold">{b.status === "active" ? "Active, autopay is on" : "Autopay: last payment failed"}</p>
          {price && <p className="muted">{price}, charged automatically from the card or UPI you approved.</p>}
          {b.end && <p>{b.status === "active" ? "Next charge" : "Paid until"}: <strong>{date(b.end)}</strong></p>}
          {b.status === "pending" && (
            <p className="text-warn">Your last payment did not go through. The payment will be tried again.{g?.rz_short_url && <> <a href={g.rz_short_url} className="underline underline-offset-4" target="_blank" rel="noreferrer">Update payment method</a>.</>}</p>
          )}
          <p className="muted">Your bank tells you before each charge, and a receipt is emailed to you after it. To stop autopay, cancel below. Read <a href="/gym/refunds" className="underline underline-offset-4">cancellation and refunds</a>.</p>
          <CancelButton />
        </section>
      )}

      {stopping && b.end && (
        <section className="card space-y-2 p-4"><p className="text-lg font-semibold">Cancelled</p><p>You will not be charged again. The gym keeps working until <strong>{date(b.end)}</strong>. You can subscribe again after that.</p></section>
      )}

      {b.status === "authenticated" && (
        <p role="status" className="card p-4">Your payment is being confirmed with the payment service. Refresh this page in a minute.</p>
      )}

      {!running && !stopping && !subscribable && b.status !== "authenticated" && (
        <p role="status" className="card p-4">Your subscription is {WORDS[b.status] ?? b.status}.{b.end && b.end > new Date() ? ` The gym keeps working until ${date(b.end)}. You can subscribe again after that.` : ""}</p>
      )}

      {subscribable && (
        <section className="card space-y-3 p-4" aria-label="Subscribe">
          <p className="text-lg font-semibold">Gym management, all features</p>
          <p className="text-2xl font-semibold tabular-nums">{price ?? "Price shown at payment"}</p>
          <p className="muted">You set up autopay once: approve the first payment now with a card or UPI AutoPay. After that it is charged automatically every {plan?.every ?? "month"}, and you are told before each charge. Cancel any time and the gym keeps working until the end of the month you paid for.</p>
          <BrowserHandoff />
          <SubscribeButton label={b.status === "none" ? "Subscribe" : "Subscribe again"} gym={s.gym.name} email={s.user.email} name={s.user.name} />
        </section>
      )}
    </div>
  );
}

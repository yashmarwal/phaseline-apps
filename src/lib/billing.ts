import "server-only";
import { q, tx } from "@/lib/db";
import { emailOwners } from "@/lib/mail";
import { receiptEmail } from "@/lib/mail-html";
import { LEGAL } from "@/lib/legal";
import { billingOn, rz, type RzPlan, type RzSub } from "@/lib/razorpay";
import { canSubscribe } from "@/lib/billing-logic";

export type SyncResult = { gymId: string; prev: string; prevEnding: boolean; status: string; ending: boolean; end: Date | null };

/**
 * Asks Razorpay what the subscription looks like now and stores it. Webhooks, the checkout return and the daily job all
 * use this, so the order they arrive in does not matter: the answer always comes from Razorpay, never from the message.
 * A slower, older answer never overwrites a newer one (rz_synced_at is the time the question was asked).
 */
export async function syncSubscription(subId: string): Promise<SyncResult | null> {
  const asked = new Date();
  const sub = await rz<RzSub>("GET", `/subscriptions/${encodeURIComponent(subId)}`);
  // Cancelled at period end: Razorpay keeps saying "active" until then and its docs do not name a field that shows the cancel is waiting.
  // has_scheduled_changes is used when it is there. Otherwise "ending" is sticky: a cancel cannot be undone, so once we know, it stays until the status changes.
  const ending = sub.status === "active" && sub.has_scheduled_changes === true;
  const r = await q<{ id: string; prev: string; prev_ending: boolean }>(
    `with old as (select id, rz_status prev, rz_ending prev_ending from gyms where rz_subscription_id = $1 for update)
     update gyms g set rz_status = $2, rz_ending = ($7 or (old.prev_ending and $2 = 'active')), rz_current_end = case when $3::bigint is null then null else to_timestamp($3::bigint) end,
       rz_short_url = $4, rz_paid_count = $5, rz_synced_at = $6
     from old where g.id = old.id and (g.rz_synced_at is null or g.rz_synced_at <= $6)
     returning g.id, old.prev, old.prev_ending`,
    [subId, sub.status, sub.current_end ?? null, sub.short_url ?? null, sub.paid_count ?? 0, asked, ending],
  );
  if (!r.length) {
    // Not the gym's current subscription. If it is still being paid for, someone is being charged for something we cannot see.
    if (sub.status === "active" || sub.status === "authenticated") console.error("[billing] UNMATCHED live subscription", subId, sub.status, JSON.stringify(sub.notes ?? {}));
    return null;
  }
  return { gymId: r[0].id, prev: r[0].prev, prevEnding: r[0].prev_ending, status: sub.status, ending: ending || (r[0].prev_ending && sub.status === "active"), end: sub.current_end ? new Date(sub.current_end * 1000) : null };
}

const day = (d: Date | null) => (d ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" }).format(d) : "");

/** Tells the owner when the state changes in a way they should know about. Never throws. */
export async function notifyChange(r: SyncResult | null): Promise<void> {
  if (!r) return;
  const cancelled = (r.status === "cancelled" && r.prev !== "cancelled") || (r.ending && !r.prevEnding);
  const key = cancelled ? "cancelled" : r.prev !== r.status ? r.status : null;
  if (!key) return;
  const msg: Record<string, [string, string]> = {
    active: ["Your subscription is active", "Thank you. Your gym subscription is active. You get a receipt by email for every payment. You can see the next charge date or cancel under Billing in the app."],
    pending: ["We could not take your subscription payment", "Your latest payment did not go through and the payment will be tried again. Open Billing in the app to update your payment method. Your gym keeps working for 5 days after the paid period ends, then turns view-only."],
    halted: ["Your subscription has stopped", "Payment kept failing, so the subscription has stopped and the app is now view-only. Open Billing to subscribe again and get full access back. Your members and payments are safe, and you can still download them."],
    cancelled: ["Your subscription is cancelled", `Your subscription is cancelled. The gym keeps working until ${day(r.end) || "the end of the paid period"}. After that you can subscribe again from Billing.`],
  };
  const m = msg[key];
  if (!m) return;
  try { await emailOwners(r.gymId, m[0], m[1]); } catch (e) { console.error("[billing] email failed", e); }
}

const METHOD: Record<string, string> = { upi: "UPI AutoPay", card: "Card", emandate: "Bank mandate", netbanking: "Net banking", wallet: "Wallet" };

/**
 * The branded receipt for one successful monthly charge (Razorpay event "subscription.charged"). Razorpay's own email still goes out;
 * this one is in the app's look and names the gym and the period. The amount and dates come from the signed event itself.
 * The caller has already de-duplicated by event id, so a repeated delivery does not send a second receipt. Never throws.
 */
export async function notifyCharge(gymId: string, ev: any): Promise<void> {
  try {
    const pay = ev?.payload?.payment?.entity;
    const sub = ev?.payload?.subscription?.entity;
    if (!pay?.id || typeof pay.amount !== "number" || pay.status === "failed") return;
    const g = (await q<{ name: string }>("select name from gyms where id = $1", [gymId]))[0];
    if (!g) return;
    const d = (sec?: number) => (sec ? day(new Date(sec * 1000)) : "");
    const r = receiptEmail({
      gym: g.name,
      amountRupees: pay.amount / 100,
      paidOn: d(pay.created_at) || day(new Date()),
      periodFrom: d(sub?.current_start) || d(pay.created_at),
      periodTo: d(sub?.current_end),
      reference: String(pay.id),
      method: METHOD[String(pay.method)] ?? "Online payment",
      seller: { name: LEGAL.name, address: LEGAL.address, email: LEGAL.email, gstin: process.env.LEGAL_GSTIN || undefined },
    });
    await emailOwners(gymId, r.subject, r.text, undefined, r.html);
  } catch (e) {
    console.error("[billing] receipt email failed", e);
  }
}

type Plan = { amount: number; currency: string; every: string };
let planCache: { at: number; value: Plan } | null = null;

/** The price lives in Razorpay. It is remembered for 10 minutes so the Billing page does not wait on Razorpay every time. */
export async function planInfo(): Promise<Plan | null> {
  if (planCache && Date.now() - planCache.at < 10 * 60_000) return planCache.value;
  try {
    const p = await rz<RzPlan>("GET", `/plans/${encodeURIComponent(process.env.RAZORPAY_PLAN_ID!)}`, undefined, 3000);
    const unit = p.period === "monthly" ? "month" : p.period === "yearly" ? "year" : p.period === "weekly" ? "week" : "day";
    const value = { amount: Math.round(p.item.amount / 100), currency: p.item.currency, every: p.interval === 1 ? unit : `${p.interval} ${unit}s` };
    planCache = { at: Date.now(), value };
    return value;
  } catch (e) {
    console.error("[billing] plan lookup failed", e);
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Gets the Razorpay subscription id that Checkout should open.
 * Step 1 (short database transaction, no network): decide what to do and "claim" the gym so a double click or a second tab
 * waits for the first instead of making another subscription. The row is NOT held during the Razorpay call.
 * Step 2 (network): reuse the gym's earlier unpaid subscription if Razorpay still says it is unpaid, otherwise create one.
 * An unpaid subscription is reused however old it is, so a late payment on it is never orphaned.
 */
export async function beginSubscription(gymId: string, gymName: string): Promise<{ subId: string } | { error: string }> {
  const claim = await tx(async (c) => {
    const g = (await c.query("select rz_status, rz_current_end, rz_ending, rz_subscription_id, rz_started_at from gyms where id = $1 for update", [gymId])).rows[0];
    if (!g) return { error: "Gym not found." } as const;
    if (g.rz_status === "creating" && g.rz_started_at && Date.now() - new Date(g.rz_started_at).getTime() < 30_000) return { wait: true } as const;
    if (g.rz_status !== "creating" && !canSubscribe(g.rz_status, g.rz_current_end, new Date(), g.rz_ending)) {
      return { error: g.rz_current_end && g.rz_status !== "pending" && (g.rz_status !== "active" || g.rz_ending)
        ? `Your paid period runs until ${day(g.rz_current_end)}. You can subscribe again after that.`
        : "This gym already has a subscription." } as const;
    }
    const earlier = g.rz_status === "created" ? (g.rz_subscription_id as string | null) : null;
    await c.query("update gyms set rz_status = 'creating', rz_started_at = now() where id = $1", [gymId]);
    return { earlier, was: g.rz_status as string } as const;
  });
  if (claim.error !== undefined) return { error: claim.error };
  if (claim.wait) {
    for (let i = 0; i < 40; i++) { // the other request is talking to Razorpay; take its result
      await sleep(300);
      const g = (await q<{ rz_status: string; rz_subscription_id: string | null }>("select rz_status, rz_subscription_id from gyms where id = $1", [gymId]))[0];
      if (g?.rz_status === "created" && g.rz_subscription_id) return { subId: g.rz_subscription_id };
      if (g && g.rz_status !== "creating") return { error: "Please refresh the page and try again." };
    }
    return { error: "That is taking longer than usual. Wait a moment and try again." };
  }

  const undo = (status: string) => q("update gyms set rz_status = $2 where id = $1 and rz_status = 'creating'", [gymId, status]);
  try {
    if (claim.earlier) {
      const old = await rz<RzSub>("GET", `/subscriptions/${encodeURIComponent(claim.earlier)}`);
      if (old.status === "created") { await undo("created"); return { subId: claim.earlier }; }
      // it moved on (paid, expired...): store what Razorpay says and let the page show it
      await undo("created");
      await syncSubscription(claim.earlier);
      return { error: "Your earlier payment is being confirmed. Refresh the page in a minute." };
    }
    const sub = await rz<RzSub>("POST", "/subscriptions", {
      plan_id: process.env.RAZORPAY_PLAN_ID,
      total_count: 120, // Razorpay needs a number of charges; 120 monthly charges is ten years
      quantity: 1,
      customer_notify: 1,
      notes: { gym_id: gymId, gym: gymName.slice(0, 60) },
    });
    await q(
      "update gyms set rz_subscription_id = $2, rz_status = 'created', rz_ending = false, rz_current_end = null, rz_short_url = $3, rz_paid_count = 0, rz_started_at = now(), rz_synced_at = now() where id = $1",
      [gymId, sub.id, sub.short_url ?? null],
    );
    return { subId: sub.id };
  } catch (e) {
    await undo(claim.was).catch(() => {}); // give the gym back its old state so it can try again
    throw e;
  }
}

/**
 * Daily safety net in case a webhook never arrived. Least recently checked first, 10 at a time, and it stops after about
 * 40 seconds, so the next day carries on where this one left off. One gym failing must not stop the rest.
 */
export async function resyncAll(budgetMs = 40_000): Promise<{ checked: number; failed: number }> {
  if (!billingOn()) return { checked: 0, failed: 0 };
  const rows = await q<{ rz_subscription_id: string }>(
    `select rz_subscription_id from gyms where rz_subscription_id is not null
       and (rz_status in ('authenticated','active','pending','paused') or (rz_status = 'created' and rz_started_at > now() - interval '2 days'))
     order by rz_synced_at nulls first`);
  const t0 = Date.now();
  let checked = 0, failed = 0;
  for (let i = 0; i < rows.length && Date.now() - t0 < budgetMs; i += 10) {
    await Promise.all(rows.slice(i, i + 10).map(async (r) => {
      checked++;
      try { await notifyChange(await syncSubscription(r.rz_subscription_id)); } catch (e) { failed++; console.error("[billing] resync failed", r.rz_subscription_id, e); }
    }));
  }
  return { checked, failed };
}

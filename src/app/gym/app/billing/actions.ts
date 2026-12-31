"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { audit } from "@/lib/audit";
import { beginSubscription, notifyChange, syncSubscription } from "@/lib/billing";
import { checkoutSignatureOk } from "@/lib/billing-logic";
import { one, q } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { billingOn, rz } from "@/lib/razorpay";
import { requireOwner } from "@/lib/session";

export type StartResult = { key: string; subscriptionId: string } | { error: string };
export type BillingState = { error?: string; ok?: string } | undefined;

/** Step 1: create the subscription. The browser then opens Razorpay Checkout with the id returned here. */
export async function startSubscription(): Promise<StartResult> {
  const s = await requireOwner({ allowLocked: true });
  if (!billingOn()) return { error: "Billing is not switched on." };
  if (!(await allow(`billing-start:${s.gym.id}`, 20, 3600))) return { error: "Too many tries. Wait a little and try again." };
  try {
    const r = await beginSubscription(s.gym.id, s.gym.name);
    if ("error" in r) return r;
    await audit(s, "billing.start", {});
    return { key: process.env.RAZORPAY_KEY_ID!, subscriptionId: r.subId };
  } catch (e) {
    console.error("[billing] start failed", e);
    return { error: "We could not reach the payment service. Check your connection and try again." };
  }
}

/**
 * Step 2: Checkout finished and gave the browser a signed receipt. The signature proves Razorpay took the payment for
 * this subscription, then we ask Razorpay for the real state. The webhook does the same later, so either one may win.
 */
export async function confirmPayment(input: { paymentId: string; subscriptionId: string; signature: string }): Promise<BillingState> {
  const s = await requireOwner({ allowLocked: true });
  const paymentId = String(input?.paymentId ?? ""), subId = String(input?.subscriptionId ?? ""), sig = String(input?.signature ?? "");
  const mine = await one<{ rz_subscription_id: string | null }>("select rz_subscription_id from gyms where id = $1", [s.gym.id]);
  if (!mine || mine.rz_subscription_id !== subId || !checkoutSignatureOk(process.env.RAZORPAY_KEY_SECRET ?? "", paymentId, subId, sig)) {
    return { error: "We could not verify that payment. If money was taken it will show up here within a few minutes." };
  }
  try {
    const r = await syncSubscription(subId);
    after(() => notifyChange(r));
    await audit(s, "billing.paid", {});
    if (r?.status !== "active") return { ok: "Payment received. The payment service is still confirming it, this page will update in a minute." };
  } catch (e) {
    console.error("[billing] confirm sync failed", e);
    return { ok: "Payment received. We are confirming it with the payment service, this page will update in a minute." };
  }
  revalidatePath("/gym/app/billing");
  return { ok: "Subscription active." };
}

/** Stops the next charge. The gym keeps working until the period that is already paid for ends. */
export async function cancelSubscription(): Promise<BillingState> {
  const s = await requireOwner({ allowLocked: true });
  const g = await one<{ rz_subscription_id: string | null; rz_status: string }>("select rz_subscription_id, rz_status from gyms where id = $1", [s.gym.id]);
  if (!g?.rz_subscription_id || !["active", "pending", "authenticated"].includes(g.rz_status)) return { error: "There is no running subscription to cancel." };
  try {
    await rz("POST", `/subscriptions/${encodeURIComponent(g.rz_subscription_id)}/cancel`, { cancel_at_cycle_end: 1 });
    let r = await syncSubscription(g.rz_subscription_id);
    // Razorpay accepted the cancel but may still show a plain "active" until the period ends, so we record that it is ending (syncSubscription keeps it)
    if (r && r.status === "active" && !r.ending) {
      await q("update gyms set rz_ending = true where id = $1 and rz_subscription_id = $2", [s.gym.id, g.rz_subscription_id]);
      r = { ...r, ending: true };
    }
    const done = r;
    after(() => notifyChange(done));
    await audit(s, "billing.cancel", {});
  } catch (e) {
    console.error("[billing] cancel failed", e);
    return { error: "We could not cancel it just now. Try again in a minute." };
  }
  revalidatePath("/gym/app/billing");
  return { ok: "Cancelled. You will not be charged again." };
}

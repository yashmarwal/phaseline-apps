import { after } from "next/server";
import { notifyChange, notifyCharge, syncSubscription } from "@/lib/billing";
import { webhookSignatureOk } from "@/lib/billing-logic";
import { one, q } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Razorpay tells us a subscription changed. We check the signature over the raw body, then ask Razorpay for the real state
 * (so repeated, late or out-of-order messages cannot leave the wrong state). A failure answers 500 so Razorpay sends it again.
 */
export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook not set up", { status: 503 });
  const raw = await req.text();
  if (!webhookSignatureOk(secret, raw, req.headers.get("x-razorpay-signature") ?? "")) return new Response("Bad signature", { status: 400 });

  let ev: any;
  try { ev = JSON.parse(raw); } catch { return new Response("Bad body", { status: 400 }); }
  const subId: unknown = ev?.payload?.subscription?.entity?.id;
  if (typeof subId !== "string") return Response.json({ ignored: true }); // payment-only events carry nothing we act on
  const eventId = req.headers.get("x-razorpay-event-id");
  if (eventId && (await one("select 1 from billing_events where event_id = $1", [eventId]))) return Response.json({ duplicate: true });

  try {
    const r = await syncSubscription(subId);
    if (eventId) await q("insert into billing_events (event_id, type, gym_id) values ($1,$2,$3) on conflict do nothing", [eventId, String(ev.event ?? ""), r?.gymId ?? null]);
    after(() => notifyChange(r));
    if (r && eventId && ev.event === "subscription.charged") after(() => notifyCharge(r.gymId, ev)); // one receipt per charge: repeated deliveries stop at the event-id check above
    return Response.json({ ok: true, matched: !!r });
  } catch (e) {
    console.error("[razorpay webhook] failed", e);
    return new Response("Try again", { status: 500 });
  }
}

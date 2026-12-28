"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { cancelSubscription, confirmPayment, startSubscription } from "./actions";

declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open(): void; on(e: string, f: (r: any) => void): void } } }

let loading: Promise<void> | null = null;
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((ok, bad) => {
    const el = document.createElement("script");
    el.src = "https://checkout.razorpay.com/v1/checkout.js";
    el.onload = () => ok();
    el.onerror = () => { loading = null; el.remove(); bad(new Error("load")); };
    document.head.appendChild(el);
  });
  return loading;
}

export function SubscribeButton({ label, gym, email, name }: { label: string; gym: string; email: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const router = useRouter();

  async function go() {
    if (busy) return;
    setBusy(true); setMsg({});
    try {
      const r = await startSubscription();
      if ("error" in r) { setMsg({ error: r.error }); setBusy(false); return; }
      await loadCheckout();
      const box = new window.Razorpay!({
        key: r.key,
        subscription_id: r.subscriptionId,
        name: "Spotter OS",
        description: gym,
        prefill: { name, email },
        handler: async (resp: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }) => {
          try {
            const v = await confirmPayment({ paymentId: resp.razorpay_payment_id, subscriptionId: resp.razorpay_subscription_id, signature: resp.razorpay_signature });
            setMsg(v ?? {});
          } catch {
            setMsg({ ok: "Payment received. We could not confirm it just now, refresh this page in a minute." });
          }
          setBusy(false);
          router.refresh();
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      box.on("payment.failed", (e: any) => { setMsg({ error: e?.error?.description || "The payment did not go through. Nothing was charged, you can try again." }); setBusy(false); });
      box.open();
    } catch {
      setMsg({ error: "Could not open the payment window. Check your connection and try again." });
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" className="btn btn-primary" disabled={busy} onClick={go}>{busy ? "Opening payment" : label}</button>
      {msg.error && <p role="alert" className="text-sm text-bad">{msg.error}</p>}
      {msg.ok && <p role="status" className="text-sm">{msg.ok}</p>}
    </div>
  );
}

export function CancelButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const router = useRouter();
  async function go() {
    if (busy || !confirm("Cancel your subscription and turn off autopay? You will not be charged again. The gym keeps working until the end of the period you already paid for.")) return;
    setBusy(true);
    setMsg((await cancelSubscription()) ?? {});
    setBusy(false);
    router.refresh();
  }
  return (
    <div className="space-y-2">
      <button type="button" className="btn" disabled={busy} onClick={go}>{busy ? "Cancelling" : "Cancel subscription"}</button>
      {msg.error && <p role="alert" className="text-sm text-bad">{msg.error}</p>}
      {msg.ok && <p role="status" className="text-sm">{msg.ok}</p>}
    </div>
  );
}

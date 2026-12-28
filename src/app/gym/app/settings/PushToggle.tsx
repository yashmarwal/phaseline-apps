"use client";
import { useEffect, useState } from "react";

const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export default function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<"checking" | "unsupported" | "off" | "on" | "blocked">("checking");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    (supported
      ? navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => (s ? "on" : Notification.permission === "denied" ? "blocked" : "off") as typeof state)
      : Promise.resolve("unsupported" as typeof state)
    ).then(setState);
  }, []);

  async function turnOn() {
    setBusy(true); setErr("");
    try {
      if ((await Notification.requestPermission()) !== "granted") { setState("blocked"); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
      const r = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!r.ok) throw new Error("save failed");
      setState("on");
    } catch { setErr("Could not turn alerts on. Please try again."); } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true); setErr("");
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
    } catch { setErr("Could not turn alerts off. Please try again."); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">Alerts on this phone</h2>
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="muted max-w-md">Get a short alert each evening with fees overdue, and when someone asks for a free trial. Only you get these, on the devices you turn this on for.</p>
        {state === "unsupported" && <p className="muted">This browser cannot show alerts. On iPhone, add the app to your home screen first.</p>}
        {state === "blocked" && <p className="muted">Alerts are blocked. Allow notifications for this site in your browser settings.</p>}
        {state === "off" && <button type="button" className="btn" onClick={turnOn} disabled={busy}>Turn on alerts</button>}
        {state === "on" && <button type="button" className="btn" onClick={turnOff} disabled={busy}>Turn off alerts</button>}
      </div>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
    </section>
  );
}

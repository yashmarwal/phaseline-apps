"use client";
import { useActionState, useEffect, useState } from "react";
import ImagePicker from "@/components/ImagePicker";
import { PRESETS, themeCss } from "@/lib/theme";
import { keepOnError } from "@/lib/keep-form";
import { saveSettings } from "./actions";

type G = { name: string; address: string | null; timings: string | null; gst_number: string | null; plan_months: number[]; plan_prices: Record<string, number>; theme: string; accent: string | null; member_prefix: string; slug: string; has_logo: boolean; logo_v: number };
const LABEL: Record<number, string> = { 1: "Monthly (1 month)", 3: "Quarterly (3 months)", 6: "Half-Yearly (6 months)", 12: "Annual (12 months)" };

export default function SettingsForm({ g }: { g: G }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  const [theme, setTheme] = useState(g.theme);
  const [custom, setCustom] = useState(!!g.accent);
  const [offered, setOffered] = useState<number[]>(g.plan_months);
  const [accent, setAccent] = useState(g.accent ?? PRESETS.find((p) => p.id === g.theme)?.accent ?? "#f26a1b");

  // live preview: a second style tag that overrides the saved theme until the page is left or saved (the saved one is in the app layout body, so this goes after it)
  useEffect(() => {
    let el = document.getElementById("theme-preview") as HTMLStyleElement | null;
    if (!el) { el = document.createElement("style"); el.id = "theme-preview"; document.body.appendChild(el); }
    el.textContent = themeCss(theme, custom ? accent : null);
  }, [theme, custom, accent]);
  useEffect(() => () => document.getElementById("theme-preview")?.remove(), []);

  return (
    <form onSubmit={keepOnError(action)} className="max-w-2xl space-y-8">
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Gym profile</h2>
        <div><label className="label" htmlFor="name">Gym name</label><input id="name" name="name" defaultValue={g.name} required maxLength={80} className="input" /></div>
        <div><label className="label" htmlFor="address">Address</label><textarea id="address" name="address" defaultValue={g.address ?? ""} rows={2} maxLength={300} className="input" /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="timings">Timings</label><input id="timings" name="timings" defaultValue={g.timings ?? ""} placeholder="5:30 AM to 10 PM" maxLength={120} className="input" /></div>
          <div><label className="label" htmlFor="gst">GST number (optional)</label><input id="gst" name="gst" defaultValue={g.gst_number ?? ""} maxLength={15} className="input uppercase" /></div>
        </div>
        <ImagePicker name="logo" label="Logo" maxSide={256} camera={false} initialSrc={g.has_logo ? `/gym/logo/${g.slug}?v=${g.logo_v}` : undefined} />
        <div>
          <span className="label">Member number prefix</span>
          <p className="input flex items-center text-mute">{g.member_prefix}-1001 <span className="ml-auto text-xs">Locked at setup</span></p>
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-semibold">Plans and prices</h2>
        <p className="muted mb-3">Tick the plan lengths you offer and set a price for each. When you record a payment the amount starts from this price, and you can still change it for that member.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[1, 3, 6, 12].map((m) => (
            <div key={m} className="card flex min-h-12 items-center gap-3 px-4 py-2">
              <label className="flex flex-1 items-center gap-3"><input type="checkbox" name="months" value={m} checked={offered.includes(m)} onChange={(e) => setOffered(e.target.checked ? [...offered, m] : offered.filter((x) => x !== m))} className="size-5" />{LABEL[m]}</label>
              {offered.includes(m) && (
                <label className="flex items-center gap-1.5 text-sm text-mute"><span aria-hidden="true">₹</span>
                  <input name={`price_${m}`} inputMode="numeric" defaultValue={g.plan_prices[String(m)] ?? ""} placeholder="Price" autoComplete="off" aria-label={`Price for ${LABEL[m]}`} className="input w-24 !min-h-10 text-right" />
                </label>
              )}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-semibold">Colours</h2>
        <p className="muted mb-3">Pick a look for your gym. Your free-trial page uses it too.</p>
        <input type="hidden" name="theme" value={theme} />
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PRESETS.map((p) => (
            <button type="button" key={p.id} role="radio" aria-checked={theme === p.id} onClick={() => setTheme(p.id)}
              className="card flex min-h-12 items-center gap-3 px-3 text-left aria-checked:border-accent aria-checked:ring-2 aria-checked:ring-accent">
              <span className="size-6 shrink-0 rounded-full border border-line" style={{ background: p.accent }} />{p.name}
            </button>
          ))}
        </div>
        <label className="mt-4 flex items-center gap-3 text-sm">
          <input type="checkbox" name="useCustom" checked={custom} onChange={(e) => setCustom(e.target.checked)} className="size-5" />
          Use my own accent colour instead
          <input type="color" name="accent" value={accent} onChange={(e) => { setAccent(e.target.value); setCustom(true); }} className="ml-auto h-11 w-14 rounded border border-line bg-card" aria-label="Custom accent colour" />
        </label>
      </section>

      {state?.error && <p role="alert" className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded-lg border border-good/40 px-3 py-2 text-sm text-good">Saved.</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Saving" : "Save settings"}</button>
    </form>
  );
}

"use client";
import { useActionState } from "react";
import { submitTrial } from "./actions";
import { SHIFTS } from "./shifts";

export default function TrialForm({ slug, gymName }: { slug: string; gymName: string }) {
  const [state, action, pending] = useActionState(submitTrial.bind(null, slug), undefined);
  if (state?.done)
    return (
      <div role="status" className="card p-6 text-center">
        <p className="text-lg font-semibold">Thank you. Your request is in.</p>
        <p className="muted mt-2">{gymName} will call you on the number you gave to fix your free trial.</p>
      </div>
    );
  const v = state?.values;
  return (
    <form action={action} className="card space-y-4 p-5">
      <div><label className="label" htmlFor="name">Your name</label><input id="name" name="name" required maxLength={80} autoComplete="name" defaultValue={v?.name} className="input" /></div>
      <div><label className="label" htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" inputMode="numeric" required autoComplete="tel" defaultValue={v?.phone} placeholder="98765 43210" className="input" /></div>
      <div><label className="label" htmlFor="email">Email (optional)</label><input id="email" name="email" type="email" autoComplete="email" defaultValue={v?.email} className="input" /></div>
      <fieldset>
        <legend className="label">When would you like to come?</legend>
        <div className="grid grid-cols-3 gap-2">
          {SHIFTS.map((s) => (
            <label key={s} className="card flex min-h-11 cursor-pointer items-center justify-center px-2 text-sm has-[:checked]:border-accent has-[:checked]:ring-2 has-[:checked]:ring-accent">
              <input type="radio" name="shift" value={s} defaultChecked={v?.shift === s} required className="sr-only" />{s}
            </label>
          ))}
        </div>
      </fieldset>
      {/* bots fill this; people never see it */}
      <div aria-hidden="true" className="absolute -left-[9999px]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state?.error && <p role="alert" className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Sending" : "Book my free trial"}</button>
    </form>
  );
}

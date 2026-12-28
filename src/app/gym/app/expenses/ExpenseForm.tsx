"use client";
import { useActionState, useEffect, useRef } from "react";
import { keepOnError } from "@/lib/keep-form";
import { addExpense } from "./actions";
import { CATEGORIES } from "@/lib/expense-categories";

export default function ExpenseForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(addExpense, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) { form.current?.reset(); form.current?.querySelector<HTMLInputElement>("#amount")?.focus(); } }, [state]);
  return (
    <form ref={form} onSubmit={keepOnError(action)} className="card space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <div><label className="label" htmlFor="spent_on">Date</label><input id="spent_on" name="spent_on" type="date" required max={today} defaultValue={today} className="input" /></div>
        <div><label className="label" htmlFor="category">What for</label><select id="category" name="category" required className="input">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="label" htmlFor="amount">Amount (₹)</label><input id="amount" name="amount" inputMode="numeric" required autoComplete="off" className="input" /></div>
        <div><label className="label" htmlFor="note">Note (optional)</label><input id="note" name="note" maxLength={200} autoComplete="off" className="input" /></div>
      </div>
      {state?.error && <p role="alert" className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{state.error}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Saving" : "Add expense"}</button>
    </form>
  );
}

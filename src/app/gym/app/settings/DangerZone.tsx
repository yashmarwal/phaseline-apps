"use client";
import { useActionState } from "react";
import { keepOnError } from "@/lib/keep-form";
import { deleteAccount, type DeleteState } from "./actions";

export default function DangerZone({ gymName }: { gymName: string }) {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteAccount, undefined);
  return (
    <details className="card max-w-2xl p-4">
      <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-bad">Delete my account</summary>
      <form onSubmit={keepOnError(action)} className="mt-3 space-y-3">
        <p className="text-sm">The subscription is cancelled right away and all your data is emailed to you as CSV files. The gym is switched off for 30 days. Log in during that time and press Restore to get it back. After 30 days (we email you the day before) everything is deleted for good.</p>
        <label className="block text-sm">Type the gym&apos;s name to confirm: <b>{gymName}</b>
          <input name="name" className="input mt-1" autoComplete="off" required />
        </label>
        <label className="block text-sm">Your password
          <input name="password" type="password" className="input mt-1" autoComplete="current-password" required />
        </label>
        {state?.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
        <button className="btn btn-danger" disabled={pending}>{pending ? "Deleting..." : "Delete my account"}</button>
      </form>
    </details>
  );
}

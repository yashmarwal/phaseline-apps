"use client";
import { showWithHistory } from "@/lib/dialog-history";
import { useActionState, useEffect, useRef } from "react";
import Icon from "./Icon";
import { deletePaymentAction, updatePaymentAction } from "@/app/gym/app/payments/actions";

type P = { id: string; member_id: string; amount: number; method: string; member_name: string };

/** Owner only. Edit changes amount and method; delete removes the record. Neither touches the due date. */
export default function PaymentRowActions({ p }: { p: P }) {
  const edit = useRef<HTMLDialogElement>(null);
  const del = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(updatePaymentAction, undefined);
  useEffect(() => { if (state?.ok) edit.current?.close(); }, [state]);

  return (
    <span className="flex gap-1.5">
      <button type="button" className="btn btn-sm !px-2.5" aria-label={`Edit payment for ${p.member_name}`} onClick={() => showWithHistory(edit.current)}><Icon name="edit" size={16} /></button>
      <button type="button" className="btn btn-sm btn-danger !px-2.5" aria-label={`Delete payment for ${p.member_name}`} onClick={() => showWithHistory(del.current)}><Icon name="trash" size={16} /></button>

      <dialog ref={edit} className="sheet" closedby="any" aria-labelledby={`e-${p.id}`}>
        <form action={action} className="space-y-4 p-4 sm:p-5">
          <h1 id={`e-${p.id}`} className="text-lg font-semibold">Correct this payment</h1>
          <p className="muted">This fixes the amount or method on the record only. It does not change {p.member_name}&apos;s due date. If that needs fixing, edit it on their profile.</p>
          <input type="hidden" name="id" value={p.id} /><input type="hidden" name="memberId" value={p.member_id} />
          <div><label className="label" htmlFor={`a-${p.id}`}>Amount (₹)</label><input id={`a-${p.id}`} name="amount" inputMode="numeric" required defaultValue={p.amount} className="input" /></div>
          <div><label className="label" htmlFor={`m-${p.id}`}>Paid by</label>
            <select id={`m-${p.id}`} name="method" defaultValue={p.method} className="input"><option value="upi">UPI</option><option value="cash">Cash</option><option value="manual">Other</option></select></div>
          {state?.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
          <div className="flex gap-2"><button className="btn btn-primary" disabled={pending}>Save</button><button type="button" className="btn" onClick={() => edit.current?.close()}>Cancel</button></div>
        </form>
      </dialog>

      <dialog ref={del} className="sheet" closedby="any" aria-labelledby={`d-${p.id}`}>
        <form action={deletePaymentAction} onSubmit={() => del.current?.close()} className="space-y-4 p-4 sm:p-5">
          <h1 id={`d-${p.id}`} className="text-lg font-semibold">Delete this payment?</h1>
          <p className="muted">The record of ₹{p.amount.toLocaleString("en-IN")} from {p.member_name} is removed. Their due date stays as it is, so fix it by hand on their profile if this payment was a mistake.</p>
          <input type="hidden" name="id" value={p.id} /><input type="hidden" name="memberId" value={p.member_id} />
          <div className="flex gap-2"><button type="button" className="btn btn-primary" autoFocus onClick={() => del.current?.close()}>Keep it</button><button className="btn btn-danger">Delete payment</button></div>
        </form>
      </dialog>
    </span>
  );
}

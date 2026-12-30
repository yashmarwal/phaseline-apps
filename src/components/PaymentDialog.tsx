"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { recordPaymentAction } from "@/app/gym/app/payments/actions";
import { isOverdue, nextDueDate, type Months } from "@/lib/fees-logic";
import { fmtDate } from "@/lib/format";
import { keepOnError } from "@/lib/keep-form";
import { showWithHistory } from "@/lib/dialog-history";

const LABEL: Record<number, string> = { 1: "Monthly", 3: "Quarterly", 6: "Half-Yearly", 12: "Annual" };
const FROM_PLAN: Record<string, number> = { Monthly: 1, Quarterly: 3, "Half-Yearly": 6, Annual: 12 };

type Member = { id: string; name: string; last_amount: number | null; plan: string | null; due_date: string | null; joined_at: string };

export default function PaymentDialog({ member, planMonths, planPrices = {}, today, defaultOpen = false, primary = true }: { member: Member; planMonths: number[]; planPrices?: Record<string, number>; today: string; defaultOpen?: boolean; primary?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(recordPaymentAction, undefined);
  const start = (member.plan && FROM_PLAN[member.plan] && planMonths.includes(FROM_PLAN[member.plan]) ? FROM_PLAN[member.plan] : planMonths[0]) as Months;
  const [months, setMonths] = useState<Months>(start);
  // the amount starts from the owner's price for the chosen plan (else the member's last amount) and stays editable; picking another plan only changes it while the owner has not typed their own
  const suggested = (m: number) => String(planPrices[String(m)] ?? member.last_amount ?? "");
  const [typed, setTyped] = useState<string | null>(null); // null until the owner types, so a plan change can still suggest its price
  const amount = typed ?? suggested(months);
  const [seen, setSeen] = useState(state);
  if (state !== seen) { setSeen(state); if (state?.ok && !state.duplicate) setTyped(null); } // saved: next time starts from the price again

  useEffect(() => { if (defaultOpen) ref.current?.showModal(); }, [defaultOpen]);
  useEffect(() => {
    if (!state?.ok || state.duplicate) return;
    ref.current?.close();
    form.current?.reset(); // fresh start next time; a failed save keeps what was typed
    const u = new URL(location.href); // opened from an alert link (?pay=1): drop it so a reload does not reopen the dialog
    if (u.searchParams.has("pay")) { u.searchParams.delete("pay"); history.replaceState(history.state, "", u); }
  }, [state]);

  const next = nextDueDate({ dueDate: member.due_date, joinedAt: member.joined_at }, months, today);
  const still = isOverdue(next, today);

  return (
    <>
      <button type="button" className={`btn ${primary ? "btn-primary" : "btn-sm"}`} onClick={() => showWithHistory(ref.current)}><Icon name="wallet" size={18} />Record payment</button>
      <dialog ref={ref} className="sheet" closedby="any" aria-labelledby={`pay-${member.id}`} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <form ref={form} onSubmit={keepOnError(action)} className="space-y-4 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div><h2 id={`pay-${member.id}`} className="text-lg font-semibold">Record payment</h2><p className="muted">{member.name}</p></div>
            <button type="button" className="btn btn-sm" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="x" size={18} /></button>
          </div>
          <input type="hidden" name="memberId" value={member.id} />

          <div>
            <label className="label" htmlFor={`amt-${member.id}`}>Amount received (₹)</label>
            <input id={`amt-${member.id}`} name="amount" inputMode="numeric" required autoFocus value={amount} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="input text-lg" />
            {planPrices[String(months)] && <p className="muted mt-1">{LABEL[months]} price is ₹{planPrices[String(months)].toLocaleString("en-IN")}. Change the amount if this member pays differently.</p>}
          </div>

          <fieldset>
            <legend className="label">Covers</legend>
            <div className="grid grid-cols-2 gap-2">
              {planMonths.map((m) => (
                <label key={m} className="card flex min-h-11 cursor-pointer items-center gap-2 px-3 has-[:checked]:border-accent has-[:checked]:ring-2 has-[:checked]:ring-accent">
                  <input type="radio" name="months" value={m} checked={months === m} onChange={() => setMonths(m as Months)} className="size-4" />{LABEL[m]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="label">Paid by</legend>
            <div className="grid grid-cols-3 gap-2">
              {(["upi", "cash", "manual"] as const).map((m, i) => (
                <label key={m} className="card flex min-h-11 cursor-pointer items-center justify-center px-3 has-[:checked]:border-accent has-[:checked]:ring-2 has-[:checked]:ring-accent">
                  <input type="radio" name="method" value={m} defaultChecked={i === 0} className="sr-only" />{m === "upi" ? "UPI" : m === "cash" ? "Cash" : "Other"}
                </label>
              ))}
            </div>
          </fieldset>

          <p className={`rounded-lg border px-3 py-2 text-sm ${still ? "border-warn/50 text-warn" : "border-line text-mute"}`} aria-live="polite">
            {still ? `Next due date would be ${fmtDate(next)}, which has already passed. The member stays overdue. Choose more months to bring them up to date.` : `Next due date: ${fmtDate(next)}`}
          </p>

          {state?.error && <p role="alert" className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{state.error}</p>}
          {state?.duplicate && <p role="status" className="rounded-lg border border-warn/50 px-3 py-2 text-sm text-warn">This exact payment was recorded a moment ago, so it was not added again.</p>}
          <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Saving" : "Save payment"}</button>
        </form>
      </dialog>
    </>
  );
}

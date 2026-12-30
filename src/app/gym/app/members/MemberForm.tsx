"use client";
import Link from "next/link";
import { useActionState } from "react";
import ImagePicker from "@/components/ImagePicker";
import { keepOnError } from "@/lib/keep-form";
import { saveMember } from "./actions";

type M = {
  id: string; number: string; name: string; phone: string; email: string | null; dob: string | null; address: string | null; plan: string | null;
  last_amount: number | null; due_date: string | null; joined_at: string; status: string; notes: string | null; photo_v: number;
};
const LABELS: Record<number, string> = { 1: "Monthly", 3: "Quarterly", 6: "Half-Yearly", 12: "Annual" };

export type Prefill = { trialId: string; name: string; phone: string; email: string | null };

export default function MemberForm({ member, planMonths, today, prefill }: { member?: M; planMonths: number[]; today: string; prefill?: Prefill }) {
  const [state, action, pending] = useActionState(saveMember, undefined);
  const plans = Array.from(new Set([...planMonths.map((m) => LABELS[m]), ...(member?.plan ? [member.plan] : [])]));
  return (
    <form onSubmit={keepOnError(action)} className="max-w-2xl space-y-8">
      {member && <input type="hidden" name="id" value={member.id} />}
      {prefill && <input type="hidden" name="trial_id" value={prefill.trialId} />}

      <section className="space-y-4">
        <ImagePicker name="photo" label="Photo" square required={!member} initialSrc={member ? `/gym/app/photo/${member.id}?v=${member.photo_v}` : undefined} />
        <p className="muted">The photo is stored privately and shown only to your staff. Please take the member&apos;s consent first.</p>
        <div><label className="label" htmlFor="name">Full name</label><input id="name" name="name" required maxLength={80} defaultValue={member?.name ?? prefill?.name} autoComplete="off" className="input" /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="phone">Mobile number</label><input id="phone" name="phone" type="tel" inputMode="numeric" required defaultValue={member?.phone ?? prefill?.phone} autoComplete="off" placeholder="98765 43210" className="input" /></div>
          <div><label className="label" htmlFor="email">Email (optional)</label><input id="email" name="email" type="email" defaultValue={member?.email ?? prefill?.email ?? ""} autoComplete="off" className="input" /></div>
          <div><label className="label" htmlFor="dob">Date of birth (optional)</label><input id="dob" name="dob" type="date" max={today} defaultValue={member?.dob ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="joined_at">Joined on</label><input id="joined_at" name="joined_at" type="date" max={today} defaultValue={member?.joined_at ?? ""} className="input" /></div>
        </div>
        <div><label className="label" htmlFor="address">Address (optional)</label><textarea id="address" name="address" rows={2} maxLength={300} defaultValue={member?.address ?? ""} className="input" /></div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Fee details</h2>
          <p className="muted">{member ? "Recording a payment updates these for you. Change them here only to correct a mistake." : "Moving from a notebook? Fill these in. Otherwise leave them empty and record the first payment later."}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="plan">Plan</label>
            <select id="plan" name="plan" defaultValue={member?.plan ?? ""} className="input"><option value="">None yet</option>{plans.map((p) => <option key={p}>{p}</option>)}</select>
          </div>
          <div><label className="label" htmlFor="last_amount">Last amount paid (₹)</label><input id="last_amount" name="last_amount" inputMode="numeric" defaultValue={member?.last_amount ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="due_date">Next due date</label><input id="due_date" name="due_date" type="date" defaultValue={member?.due_date ?? ""} className="input" /></div>
        </div>
      </section>

      {member && (
        <section className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="number">Member number</label><input id="number" name="number" required maxLength={20} defaultValue={member.number} className="input" /></div>
          <div>
            <label className="label" htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={member.status} className="input"><option value="active">Active</option><option value="paused">Paused</option><option value="left">Left</option></select>
          </div>
        </section>
      )}

      <div><label className="label" htmlFor="notes">Staff notes (never shown to the member)</label><textarea id="notes" name="notes" rows={3} maxLength={1000} defaultValue={member?.notes ?? ""} className="input" /></div>

      {state?.error && <p role="alert" className={`rounded-lg border px-3 py-2 text-sm ${state.dup ? "border-warn/50 text-warn" : "border-bad/40 text-bad"}`}>{state.error}{state.dup && <> <Link prefetch={false} href={`/gym/app/members/${state.dup.id}`} target="_blank" className="font-medium underline underline-offset-4">Open {state.dup.name}</Link></>}</p>}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving" : member ? "Save changes" : "Add member"}</button>
        {state?.dup && <button name="confirm_dup" value="1" className="btn" disabled={pending}>{member ? "Save anyway" : "Add anyway"}</button>}
        <Link prefetch={false} href={member ? `/gym/app/members/${member.id}` : "/gym/app/members"} className="btn">Cancel</Link>
      </div>
    </form>
  );
}

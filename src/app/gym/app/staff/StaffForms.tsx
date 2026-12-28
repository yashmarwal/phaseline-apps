"use client";
import { useActionState } from "react";
import { addStaff, resetStaffPassword } from "./actions";

const Msg = ({ s }: { s: { error?: string; ok?: string } | undefined }) =>
  s?.error ? <p role="alert" className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{s.error}</p> : s?.ok ? <p role="status" className="rounded-lg border border-good/40 px-3 py-2 text-sm text-good">{s.ok}</p> : null;

export function AddStaff() {
  const [state, action, pending] = useActionState(addStaff, undefined);
  return (
    <form action={action} className="card space-y-4 p-5" key={state?.ok ?? "form"}>
      <div className="grid gap-4 sm:grid-cols-3">
        <div><label className="label" htmlFor="sname">Name</label><input id="sname" name="name" required maxLength={80} defaultValue={state?.values?.name} autoComplete="off" className="input" /></div>
        <div><label className="label" htmlFor="semail">Login email</label><input id="semail" name="email" type="email" required defaultValue={state?.values?.email} autoComplete="off" className="input" /></div>
        <div><label className="label" htmlFor="spass">Password</label><input id="spass" name="password" type="text" required minLength={8} autoComplete="off" placeholder="At least 8 characters" className="input" /></div>
      </div>
      <Msg s={state} />
      <button className="btn btn-primary" disabled={pending}>{pending ? "Adding" : "Add front desk login"}</button>
    </form>
  );
}

export function ResetPassword({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(resetStaffPassword, undefined);
  return (
    <details className="w-full">
      <summary className="btn btn-sm inline-flex cursor-pointer list-none">Change password</summary>
      <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={id} />
        <div className="min-w-48 flex-1"><label className="label" htmlFor={`pw-${id}`}>New password for {name}</label><input id={`pw-${id}`} name="password" type="text" required minLength={8} autoComplete="off" className="input" /></div>
        <button className="btn btn-sm btn-primary" disabled={pending}>Save</button>
        <div className="w-full"><Msg s={state} /></div>
      </form>
    </details>
  );
}

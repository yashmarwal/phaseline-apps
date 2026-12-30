"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { login, requestReset, resendLoginCode, resendSignupCode, resetPassword, signup, verifyLogin, verifySignup, type FormState } from "./actions";

function Err({ state }: { state: FormState }) {
  return state?.error ? <p role="alert" className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{state.error}</p> : null;
}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} className="input" /></div>
      <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required className="input" /></div>
      <Err state={state} />
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Logging in" : "Log in"}</button>
      <p className="text-center text-sm text-mute"><Link prefetch={false} href="/gym/forgot" className="underline underline-offset-4">Forgot your password?</Link></p>
      <p className="text-center text-sm text-mute">New here? <Link prefetch={false} href="/gym/signup" className="underline underline-offset-4">Create your gym</Link></p>
    </form>
  );
}

const guessPrefix = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  const [prefix, setPrefix] = useState("");
  const [touched, setTouched] = useState(false);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="gymName">Gym name</label>
        <input id="gymName" name="gymName" required maxLength={80} defaultValue={state?.values?.gymName} className="input" onChange={(e) => !touched && setPrefix(guessPrefix(e.target.value))} />
      </div>
      <div>
        <label className="label" htmlFor="prefix">Member number prefix</label>
        <input id="prefix" name="prefix" required minLength={2} maxLength={5} value={prefix} onChange={(e) => { setTouched(true); setPrefix(e.target.value.replace(/[^A-Za-z]/g, "").toUpperCase()); }} className="input uppercase" aria-describedby="prefix-help" />
        <p id="prefix-help" className="muted mt-1">Members get numbers like {prefix || "FF"}-1001. You choose this once and it cannot be changed later.</p>
      </div>
      <div><label className="label" htmlFor="name">Your name</label><input id="name" name="name" autoComplete="name" required maxLength={80} defaultValue={state?.values?.name} className="input" /></div>
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} className="input" /></div>
      <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className="input" /><p className="muted mt-1">At least 8 characters.</p></div>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0" />
        <span>I will take each member&apos;s consent before saving their photo and details in this app.</span>
      </label>
      <p className="text-sm text-mute">By creating a gym you agree to the <a href="/gym/terms" className="underline underline-offset-4">terms of service</a> and the <a href="/gym/privacy" className="underline underline-offset-4">privacy policy</a>, including this: Spotter AI questions you type are saved by Phaseline with names, member numbers, phone numbers and emails removed, to improve Spotter AI; you can switch this off in Settings. If the subscription is not paid, the app turns view-only 5 days after the paid period ends, and the gym&apos;s data is deleted 3 months later (we email you a month, a week and a day before). If you delete your account, everything is deleted after 30 days.</p>
      <Err state={state} />
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Creating" : "Create your gym"}</button>
      <p className="text-center text-sm text-mute">Already have a gym here? <Link prefetch={false} href="/gym/login" className="underline underline-offset-4">Log in</Link></p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestReset, undefined);
  if (state?.sent) return <p role="status" className="card p-4">{state.sent}</p>;
  return (
    <form action={action} className="space-y-4">
      <div><label className="label" htmlFor="email">Email you log in with</label><input id="email" name="email" type="email" autoComplete="email" required className="input" /></div>
      {state?.error && <p role="alert" className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Sending" : "Email me a link"}</button>
      <p className="text-center text-sm text-mute"><Link prefetch={false} href="/gym/login" className="underline underline-offset-4">Back to log in</Link></p>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div><label className="label" htmlFor="password">New password</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className="input" /><p className="muted mt-1">At least 8 characters.</p></div>
      <div><label className="label" htmlFor="again">Type it again</label><input id="again" name="again" type="password" autoComplete="new-password" required minLength={8} className="input" /></div>
      {state?.error && <p role="alert" className="rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Saving" : "Save new password"}</button>
    </form>
  );
}

export function VerifyForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(verifySignup, undefined);
  const [again, resend, sending] = useActionState(resendSignupCode, undefined);
  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="code">6-digit code</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus className="input otp-input" aria-describedby="code-help" />
          <p id="code-help" className="muted mt-1">Sent to {email}. It works for 10 minutes.</p>
        </div>
        <Err state={state} />
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Checking" : "Verify and create my gym"}</button>
      </form>
      <form action={resend} className="text-center text-sm text-mute">
        <button className="underline underline-offset-4" disabled={sending}>{sending ? "Sending" : "Send a new code"}</button>
        {" or "}<Link prefetch={false} href="/gym/signup" className="underline underline-offset-4">use a different email</Link>
        {again?.sent && <p role="status" className="mt-2">{again.sent}</p>}
        {again?.error && <p role="alert" className="mt-2 text-bad">{again.error}</p>}
      </form>
    </div>
  );
}

export function LoginVerifyForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(verifyLogin, undefined);
  const [again, resend, sending] = useActionState(resendLoginCode, undefined);
  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="code">6-digit code</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus className="input otp-input" aria-describedby="code-help" />
          <p id="code-help" className="muted mt-1">Sent to {email}. It works for 10 minutes.</p>
        </div>
        <Err state={state} />
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Checking" : "Log in"}</button>
      </form>
      <form action={resend} className="text-center text-sm text-mute">
        <button className="underline underline-offset-4" disabled={sending}>{sending ? "Sending" : "Send a new code"}</button>
        {" or "}<Link prefetch={false} href="/gym/login" className="underline underline-offset-4">use a different account</Link>
        {again?.sent && <p role="status" className="mt-2">{again.sent}</p>}
        {again?.error && <p role="alert" className="mt-2 text-bad">{again.error}</p>}
      </form>
    </div>
  );
}

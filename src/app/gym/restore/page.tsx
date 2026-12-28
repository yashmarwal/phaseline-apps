import { redirect } from "next/navigation";
import LogoutForm from "@/components/LogoutForm";
import { getSession } from "@/lib/session";
import { accountEraseOn } from "@/lib/lifecycle-logic";
import { istDate } from "@/lib/fees-logic";
import { fmtDate } from "@/lib/format";
import { restoreAccount } from "./actions";

export const metadata = { title: "Account switched off" };

export default async function Restore() {
  const s = await getSession();
  if (!s) redirect("/gym/login");
  if (!s.gym.deletion) redirect("/gym/app");
  const erase = accountEraseOn(istDate(s.gym.deletion));
  const owner = s.user.role === "owner";
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5 py-10">
      <h1 className="h1">{s.gym.name} is switched off</h1>
      <p>The account was marked for deletion. On <b>{fmtDate(erase)}</b> everything in it is deleted for good: members, payments, photos and staff logins.</p>
      {owner ? (
        <>
          <p className="muted">Changed your mind? Restore it and everything comes back as it was. The subscription was cancelled, so you subscribe again from Billing.</p>
          <form action={restoreAccount}><button className="btn btn-primary w-full">Restore my gym</button></form>
        </>
      ) : (
        <p className="muted">Ask the gym owner to log in if the account should be kept.</p>
      )}
      <LogoutForm><button className="btn w-full">Log out</button></LogoutForm>
    </main>
  );
}

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { PENDING_COOKIE } from "@/lib/auth";
import { VerifyForm } from "../../AuthForms";
import AuthShell from "../../AuthShell";

export const metadata = { title: "Check your email", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  if (await getSession()) redirect("/gym/app");
  const email = (await cookies()).get(PENDING_COOKIE)?.value;
  if (!email) redirect("/gym/signup");
  return (
    <AuthShell title="Check your email" intro="Your gym is created once you enter the code we emailed. This makes sure the address is yours.">
      <VerifyForm email={email} />
    </AuthShell>
  );
}

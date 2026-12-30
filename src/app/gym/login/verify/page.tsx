import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { LOGIN_PENDING_COOKIE, readPending } from "@/lib/auth";
import { one } from "@/lib/db";
import { LoginVerifyForm } from "../../AuthForms";
import AuthShell from "../../AuthShell";

export const metadata = { title: "Enter your code", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  if (await getSession()) redirect("/gym/app");
  const userId = readPending((await cookies()).get(LOGIN_PENDING_COOKIE)?.value);
  if (!userId) redirect("/gym/login");
  const u = await one<{ email: string }>("select email from users where id = $1", [userId]);
  if (!u) redirect("/gym/login");
  return (
    <AuthShell title="Enter your code" intro="Your password was right. We emailed a 6-digit code to finish logging in. This keeps your gym safe if someone learns your password.">
      <LoginVerifyForm email={u.email} />
    </AuthShell>
  );
}

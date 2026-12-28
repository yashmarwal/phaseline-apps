import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { LoginForm } from "../AuthForms";
import AuthShell from "../AuthShell";

export const metadata = { title: "Log in to your gym" };

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  if (await getSession()) redirect("/gym/app");
  return (
    <AuthShell title="Log in to your gym">
      {reset && <p role="status" className="card mb-4 p-3 text-sm">Your password is changed. Log in with the new one.</p>}
      <LoginForm />
    </AuthShell>
  );
}

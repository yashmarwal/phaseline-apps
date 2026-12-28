import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { billingOn } from "@/lib/razorpay";
import { SignupForm } from "../AuthForms";
import AuthShell from "../AuthShell";

export const metadata = { title: "Create your gym" };

export default async function Page() {
  if (await getSession()) redirect("/gym/app");
  return (
    <AuthShell title="Create your gym" intro={billingOn() ? "Next you subscribe to start using the app. You see the price first and can cancel any time." : "It takes a minute."}>
      <SignupForm />
    </AuthShell>
  );
}

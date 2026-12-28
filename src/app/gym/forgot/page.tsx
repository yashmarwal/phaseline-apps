import { ForgotForm } from "../AuthForms";
import AuthShell from "../AuthShell";

export const metadata = { title: "Forgot your password" };

export default function Page() {
  return (
    <AuthShell title="Forgot your password?" intro="Enter your email and we will send a link to set a new one.">
      <ForgotForm />
    </AuthShell>
  );
}

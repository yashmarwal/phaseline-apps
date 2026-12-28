import AppShell from "@/components/AppShell";
import PwaBits from "@/components/PwaBits";
import { requireSession } from "@/lib/session";
import { themeCss } from "@/lib/theme";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await requireSession({ allowLocked: true }); // each page checks the subscription itself, because this layout does not re-run on every navigation
  return <><style dangerouslySetInnerHTML={{ __html: themeCss(session.gym.theme, session.gym.accent) }} /><PwaBits /><AppShell session={session}>{children}</AppShell></>;
}

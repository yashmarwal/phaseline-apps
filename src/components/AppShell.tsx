import Link from "next/link";
import Calculator from "./Calculator";
import CommandPalette from "./CommandPalette";
import { SideNav, TabNav } from "./Nav";
import SideMenu from "./SideMenu";
import { navFor } from "@/lib/nav";
import { dockBadges } from "@/lib/badges";
import { fmtDate, initials } from "@/lib/format";
import AccountPanel from "./AccountPanel";
import type { Session } from "@/lib/session";

function Brand({ s }: { s: Session }) {
  return (
    <Link prefetch={false} href="/gym/app" className="flex min-h-11 min-w-0 items-center gap-3">
      {s.gym.hasLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/gym/logo/${s.gym.slug}?v=${s.gym.logoV}`} alt="" className="size-9 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-sm font-bold text-accent-ink">{initials(s.gym.name)}</span>
      )}
      <span className="truncate font-semibold">{s.gym.name}</span>
    </Link>
  );
}

const when = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long" }).format(d);

/** The one notice at the top of every screen when the subscription needs attention. */
function BillingNote({ s }: { s: Session }) {
  const b = s.gym.billing;
  if (!b.on) return null;
  const owner = s.user.role === "owner";
  const open = owner ? <Link prefetch={false} href="/gym/app/billing" className="underline underline-offset-4">Open billing</Link> : <span>Ask the owner to open Billing.</span>;
  let text: string | null = null, bad = false;
  if (!b.access) {
    if (!b.end) return null; // never paid: the billing page already says what to do
    bad = true;
    text = `View only: the subscription is not active, so nothing can be added or changed. All your data is kept until ${b.eraseOn ? fmtDate(b.eraseOn) : "three months from now"}, then it is deleted. You can still look at everything and download your data. Subscribe again to carry on.`;
  } else if (b.graceUntil) {
    text = `Your subscription payment has not been received. The app turns view-only on ${when(b.graceUntil)} unless it goes through. Update your payment method to keep working.`;
  } else if (owner) {
    const stopping = b.status === "cancelled" || (b.status === "active" && b.ending);
    const day = b.end ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long" }).format(b.end) : "";
    text = b.status === "pending" ? "Your last subscription payment did not go through. Update your payment method so the gym keeps working."
      : stopping ? `Your subscription ends on ${day}. Subscribe again after that to keep using the app.` : null;
  }
  return text ? <p role="status" className={`card mb-4 flex flex-wrap items-center justify-between gap-2 p-3 text-sm ${bad ? "border-bad/40" : ""}`}><span>{text}</span>{open}</p> : null;
}

export default async function AppShell({ session: s, children }: { session: Session; children: React.ReactNode }) {
  const viewOnly = s.gym.billing.on && !s.gym.billing.access && !!s.gym.billing.end;
  const items = navFor(s.user.role).filter((i) => !(viewOnly && i.ai)); // no Spotter AI while view-only
  const tabs = items.filter((i) => i.tab);
  const badges = await dockBadges(s.gym.id);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:shadow">Skip to content</a>
      {/* desktop: sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line bg-card p-4 lg:flex">
        <Brand s={s} />
        <SideNav items={items} />
        <div className="mt-auto"><AccountPanel stacked name={s.user.name} role={s.user.role} installable={s.gym.billing.access} /></div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 border-b border-line bg-card px-4 lg:px-8">
          <div className="min-w-0 flex-1 lg:hidden"><Brand s={s} /></div>
          <div className="hidden flex-1 lg:block" />
          <CommandPalette pages={items.map(({ href, label, icon }) => ({ href, label, icon }))} />
          <Calculator />
          <SideMenu items={items.filter((i) => !i.tab).map(({ href, label, icon }) => ({ href, label, icon }))} trials={badges.trials} overdue={badges.overdue} name={s.user.name} role={s.user.role} installable={s.gym.billing.access} />
        </header>
        <main id="main" data-view-only={viewOnly || undefined} tabIndex={-1} className="mx-auto w-full max-w-6xl outline-none flex-1 px-4 py-5 pb-40 lg:px-8 lg:py-8 lg:pb-10"><BillingNote s={s} />{children}</main>
      </div>

      {/* phone: bottom tabs */}
      <TabNav items={tabs} owner={s.user.role === "owner"} ai={items.some((i) => i.ai)} viewOnly={viewOnly} />
    </div>
  );
}

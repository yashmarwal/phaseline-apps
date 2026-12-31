"use client";
import Link from "next/link";
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { dialogLink, showWithHistory } from "@/lib/dialog-history";
import Icon from "./Icon";
import AccountPanel from "./AccountPanel";

type Item = { href: string; label: string; icon: string };

/** Phone only: the menu button in the header opens every screen that is not in the bottom dock, sliding in from the side. */
export default function SideMenu({ items, trials, overdue, name, role, installable }: { items: Item[]; trials: number; overdue: boolean; name: string; role: string; installable: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const flag = (href: string) => (href.endsWith("/trials") && trials ? `${trials} new` : href.endsWith("/alerts") && overdue ? "Overdue fees" : null);
  const label = trials ? `Menu, ${trials} new trial ${trials === 1 ? "request" : "requests"}` : overdue ? "Menu, a fee is overdue" : "Menu";
  return (
    <>
      <button type="button" className="btn btn-sm relative lg:hidden" aria-label={label} aria-haspopup="dialog" onClick={() => showWithHistory(ref.current)}>
        <Icon name="menu" size={20} />
        {trials > 0 && <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-bad px-1 text-xs font-bold leading-none text-white ring-2 ring-card">{trials > 9 ? "9+" : trials}</span>}
        {!trials && overdue && <span aria-hidden="true" className="absolute -right-1 -top-1 size-2.5 rounded-full bg-bad ring-2 ring-card" />}
      </button>
      <dialog ref={ref} className="sheet side" closedby="any" aria-labelledby="menu-title">
        <div className="flex h-full flex-col p-3">
          <div className="mb-1 flex items-center justify-between px-1">
            <h2 id="menu-title" className="text-lg font-semibold">Menu</h2>
            <button type="button" className="btn btn-sm" aria-label="Close menu" onClick={() => ref.current?.close()}><Icon name="x" size={18} /></button>
          </div>
          <nav aria-label="All screens" className="flex-1 overflow-y-auto">
            <ul>
              {items.map((i) => (
                <li key={i.href}>
                  <Link prefetch={false} href={i.href} onClick={(e) => dialogLink(e, ref.current, router, i.href)} className="flex min-h-12 items-center gap-3 rounded-lg px-2 font-medium">
                    <Icon name={i.icon} className="text-mute" />{i.label}
                    {flag(i.href) && <span className="chip ml-auto border-bad/50 text-bad">{flag(i.href)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="border-t border-line pt-3">
            <AccountPanel name={name} role={role} installable={installable} />
          </div>
        </div>
      </dialog>
    </>
  );
}

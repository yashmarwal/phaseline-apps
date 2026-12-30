"use client";
import Link from "next/link";
import { useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { dialogLink, showWithHistory } from "@/lib/dialog-history";
import Icon from "./Icon";

/** Top row of the phone dock. The bar opens Spotter AI (or, without it, the quick-add sheet); the square button opens the three things done most often, one tap from any screen. */
export default function QuickAdd({ owner, ai }: { owner: boolean; ai: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const onAsk = usePathname().startsWith("/gym/app/ask"); // that page has its own question box
  const rows = [
    { href: "/gym/app/payments?pick=1", icon: "wallet", title: "Record payment", hint: "A member paid their fee" },
    { href: "/gym/app/members/new", icon: "plus", title: "Add member", hint: "New joining, with photo" },
    ...(owner ? [{ href: "/gym/app/expenses", icon: "receipt", title: "Add expense", hint: "Rent, bills, repairs" }] : []),
  ];
  const bar = "flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-line bg-canvas px-3.5 text-left text-[0.92rem] text-mute active:scale-[0.99]";
  return (
    <>
      {!onAsk && (
        <div className="flex items-center gap-2.5 px-3 pb-1 pt-2.5">
          {ai ? (
            <Link prefetch={false} href="/gym/app/ask?focus=1" className={bar}>
              <span className="text-accent-text"><Icon name="ai" size={20} /></span>
              <span className="truncate">Ask Spotter AI about your gym</span>
            </Link>
          ) : (
            <button type="button" onClick={() => showWithHistory(ref.current)} aria-haspopup="dialog" className={bar}>
              <span className="truncate">Record a payment or add a member</span>
            </button>
          )}
          <button type="button" onClick={() => showWithHistory(ref.current)} aria-label="Quick add" aria-haspopup="dialog"
            className="quick-add grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink active:scale-95">
            <Icon name="plus" size={24} />
          </button>
        </div>
      )}
      <dialog ref={ref} className="sheet" closedby="any" aria-labelledby="quick-title">
        <div className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 id="quick-title" className="text-lg font-semibold">Quick add</h2>
            <button type="button" className="btn btn-sm" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="x" size={18} /></button>
          </div>
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.href}>
                <Link prefetch={false} href={r.href} onClick={(e) => dialogLink(e, ref.current, router, r.href)} className="flex min-h-16 items-center gap-4 rounded-lg px-1">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink"><Icon name={r.icon} size={20} /></span>
                  <span className="min-w-0"><span className="block font-medium">{r.title}</span><span className="muted block">{r.hint}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}

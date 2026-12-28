"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import Icon from "./Icon";

type Item = { label: string; count: number; href: string };

/** Shown once a day, only if something needs attention. Remembered per device. */
export default function DailyPopup({ gymId, date, items }: { gymId: string; date: string; items: Item[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const live = items.filter((i) => i.count > 0);
  useEffect(() => {
    const key = `pl-popup:${gymId}`;
    if (live.length && localStorage.getItem(key) !== date) {
      localStorage.setItem(key, date);
      ref.current?.showModal();
    }
  }, [gymId, date, live.length]);

  if (!live.length) return null;
  return (
    <dialog ref={ref} className="sheet" closedby="any" aria-labelledby="daily-title" data-testid="daily-popup">
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between"><h2 id="daily-title" className="text-lg font-semibold">Needs your attention today</h2>
          <button type="button" className="btn btn-sm" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="x" size={18} /></button></div>
        <ul className="divide-y divide-line rounded-lg border border-line">
          {live.map((i) => (
            <li key={i.label}><Link prefetch={false} href={i.href} onClick={() => ref.current?.close()} className="flex min-h-12 items-center justify-between px-3"><span>{i.label}</span><span className="font-semibold tabular-nums">{i.count}</span></Link></li>
          ))}
        </ul>
        <button type="button" className="btn btn-primary w-full" autoFocus onClick={() => ref.current?.close()}>Got it</button>
      </div>
    </dialog>
  );
}

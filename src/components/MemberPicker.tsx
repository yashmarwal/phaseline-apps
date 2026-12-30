"use client";
import { goFromDialog, showWithHistory } from "@/lib/dialog-history";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

type R = { id: string; name: string; number: string; phone: string };

/** "Record payment" from the payments page: find the member, then continue on their profile. */
export default function MemberPicker({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [res, setRes] = useState<R[]>([]);
  const [term, setTerm] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => { // opened from the quick-add button (?pick=1): open once, then drop it so a reload does not reopen it
    if (!defaultOpen) return;
    ref.current?.showModal();
    const u = new URL(location.href); u.searchParams.delete("pick"); history.replaceState(history.state, "", u);
  }, [defaultOpen]);

  function search(v: string) {
    setTerm(v);
    clearTimeout(timer.current);
    if (v.trim().length < 2) return setRes([]);
    timer.current = setTimeout(async () => {
      const r = await fetch(`/gym/app/members/search?q=${encodeURIComponent(v.trim())}`);
      if (r.ok) setRes(await r.json());
    }, 150);
  }

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => showWithHistory(ref.current)}><Icon name="wallet" size={18} />Record payment</button>
      <dialog ref={ref} className="sheet top" closedby="any" aria-labelledby="pick-title">
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex items-center justify-between"><h1 id="pick-title" className="text-lg font-semibold">Who paid?</h1>
            <button type="button" className="btn btn-sm" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="x" size={18} /></button></div>
          <input type="search" autoFocus value={term} onChange={(e) => search(e.target.value)} placeholder="Name, number or phone" aria-label="Find a member" className="input" />
          <ul className="max-h-72 divide-y divide-line overflow-y-auto">
            {res.map((m) => (
              <li key={m.id}><button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 px-1 text-left hover:bg-canvas" onClick={() => goFromDialog(ref.current, router, `/gym/app/members/${m.id}?pay=1`)}>
                <span className="font-medium">{m.name}</span><span className="muted">{m.number} · {m.phone}</span></button></li>
            ))}
            {term.trim().length >= 2 && res.length === 0 && <li className="muted py-3">No member found for this.</li>}
          </ul>
        </div>
      </dialog>
    </>
  );
}

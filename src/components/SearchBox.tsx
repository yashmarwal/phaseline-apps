"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useTransition } from "react";
import Icon from "./Icon";

/** Search as you type. Updates ?q= after a short pause, so the list refreshes without a button. */
export default function SearchBox({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function onChange(v: string) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      if (v.trim()) p.set("q", v.trim()); else p.delete("q");
      start(() => router.replace(`?${p.toString()}`, { scroll: false }));
    }, 180);
  }

  return (
    <div className="relative" aria-busy={pending}>
      <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
      <input type="search" defaultValue={sp.get("q") ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="input !pl-10" enterKeyHint="search" />
    </div>
  );
}

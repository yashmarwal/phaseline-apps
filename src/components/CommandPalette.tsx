"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { goFromDialog, showWithHistory } from "@/lib/dialog-history";

type Hit = { key: string; href: string; title: string; hint: string };
type Member = { id: string; name: string; number: string; phone: string };

/** Ctrl/Cmd+K (or the search button) opens one box that finds members and jumps to any page. */
export default function CommandPalette({ pages }: { pages: { href: string; label: string; icon: string }[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const id = useId();
  const [term, setTerm] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [at, setAt] = useState(0);

  const open = () => { showWithHistory(ref.current); input.current?.focus(); };
  const close = () => ref.current?.close();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (ref.current?.open) close(); else open(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (term.trim().length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/gym/app/members/search?q=${encodeURIComponent(term.trim())}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((m) => setMembers(m))
        .catch(() => {});
    }, 120);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [term]);

  const t = term.trim().toLowerCase();
  const hits: Hit[] = [
    ...(t.length >= 2 ? members : []).map((m) => ({ key: `m-${m.id}`, href: `/gym/app/members/${m.id}`, title: m.name, hint: `${m.number} · ${m.phone}` })),
    ...pages.filter((p) => !t || p.label.toLowerCase().includes(t)).map((p) => ({ key: `p-${p.href}`, href: p.href, title: p.label, hint: "Go to page" })),
  ];
  const cur = Math.min(at, Math.max(0, hits.length - 1));

  function go(h?: Hit) {
    if (!h) return;
    goFromDialog(ref.current, router, h.href);
  }

  return (
    <>
      <button type="button" onClick={open} className="btn btn-sm" aria-label="Search members and pages" aria-keyshortcuts="Control+K Meta+K">
        <Icon name="search" size={16} /><span className="hidden lg:inline">Search</span><kbd className="hidden rounded border border-line px-1.5 text-xs text-mute lg:inline">Ctrl K</kbd>
      </button>
      <dialog ref={ref} className="sheet top" closedby="any" aria-label="Search" onClose={() => { setTerm(""); setMembers([]); setAt(0); }}>
        <div className="p-3">
          <input
            ref={input} autoFocus type="search" value={term} onChange={(e) => { setTerm(e.target.value); setAt(0); }}
            placeholder="Find a member or jump to a page" className="input" autoComplete="off" enterKeyHint="go"
            role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={hits[cur] ? `${id}-${hits[cur].key}` : undefined} aria-label="Find a member or jump to a page"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setAt((cur + 1) % Math.max(1, hits.length)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setAt((cur - 1 + hits.length) % Math.max(1, hits.length)); }
              else if (e.key === "Enter") { e.preventDefault(); go(hits[cur]); }
            }}
          />
          <ul id={`${id}-list`} role="listbox" aria-label="Results" className="mt-2 max-h-[40dvh] lg:max-h-[55dvh] overflow-y-auto">
            {hits.map((h, i) => (
              <li key={h.key} id={`${id}-${h.key}`} role="option" aria-selected={i === cur}>
                <button type="button" tabIndex={-1} onClick={() => go(h)} onMouseMove={() => setAt(i)}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-3 text-left ${i === cur ? "bg-canvas" : ""}`}>
                  <span className="font-medium">{h.title}</span><span className="muted">{h.hint}</span>
                </button>
              </li>
            ))}
            {hits.length === 0 && <li className="muted px-3 py-4">{t.length < 2 ? "Type at least 2 letters of a name, number or phone." : "No member or page matches."}</li>}
          </ul>
        </div>
      </dialog>
    </>
  );
}

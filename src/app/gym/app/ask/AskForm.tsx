"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { ask } from "./actions";
import Link from "next/link";
import { QUICK, isQuick, type Person, type QuickId } from "@/lib/spotter-logic";
import Icon from "@/components/Icon";
import { DueBadge } from "@/components/MemberBits";
import { initials } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";

const CARDS: { id: QuickId; icon: string }[] = [
  { id: "call", icon: "phone" },
  { id: "month", icon: "chart" },
  { id: "birthdays", icon: "gift" },
  { id: "methods", icon: "wallet" },
];

/** Types the answer out. The full text sits invisibly underneath so the box never changes size, and a screen reader gets the whole answer at once. People who ask for less motion get it instantly. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches; // less motion: the whole answer on the first tick
    const step = still ? text.length : Math.max(2, Math.ceil(text.length / 150)); // long answers still finish in about 2.5 seconds
    const id = setInterval(() => setN((v) => { if (v + step >= text.length) { clearInterval(id); return text.length; } return v + step; }), 16);
    return () => clearInterval(id);
  }, [text]);
  return (
    <span className="grid">
      <span className="sr-only">{text}</span>
      <span aria-hidden className="invisible col-start-1 row-start-1">{text}</span>
      <span aria-hidden className={`col-start-1 row-start-1 ${n < text.length ? "caret" : ""}`}>{text.slice(0, n)}</span>
    </span>
  );
}

/** The members an answer is about: who they are, where their fee stands, and one tap to call or WhatsApp. Owing members get the fee reminder already typed. */
function People({ list, today }: { list: Person[]; today: string }) {
  const btn = "btn w-11 shrink-0 px-0";
  return (
    <ul aria-label="Members in this answer" className="card divide-y divide-line overflow-hidden motion-safe:[animation:fade_0.4s_ease-out_0.5s_backwards]">
      {list.map((m) => (
        <li key={m.id} className="flex items-center gap-3 p-3.5">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-sm font-semibold text-mute">{initials(m.name)}</span>
          <div className="min-w-0 flex-1">
            <p className="leading-snug"><Link prefetch={false} href={`/gym/app/members/${m.id}`} className="font-medium underline-offset-4 hover:underline">{m.name}</Link> <span className="muted whitespace-nowrap">{m.number}</span></p>
            <p className="mt-1.5 flex flex-col items-start gap-1 [&_.chip]:whitespace-nowrap"><DueBadge due={m.due} status={m.status} today={today} />{m.note && <span className="muted">{m.note}</span>}</p>
          </div>
          <a href={m.owes ? `/gym/app/members/${m.id}/remind` : waLink(m.phone)} target="_blank" rel="noopener noreferrer" className={btn} aria-label={m.owes ? `WhatsApp ${m.name} a fee reminder` : `WhatsApp ${m.name}`}><Icon name="whatsapp" size={20} /></a>
          <a href={`tel:+91${m.phone}`} className={btn} aria-label={`Call ${m.name}`}><Icon name="phone" size={20} /></a>
        </li>
      ))}
    </ul>
  );
}


export default function AskForm({ focus = false, figures, today }: { focus?: boolean; figures: Record<QuickId, string>; today: string }) {
  const [state, action, pending] = useActionState(ask, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState("");
  const chat = state?.chat ?? [];

  const quick = (id: QuickId) => {
    const f = formRef.current!, q = f.elements.namedItem("q") as HTMLInputElement, h = f.elements.namedItem("quick") as HTMLInputElement;
    q.required = false; h.value = id; f.requestSubmit(); // the form data is read at submit, so the form can be put back straight away
    h.value = ""; q.required = true;
  };

  // newest message into view, and the question box ready for the next one
  useEffect(() => {
    if (!pending && !chat.length && !state?.error) return;
    endRef.current?.scrollIntoView({ block: "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (!pending && matchMedia("(pointer: fine)").matches) formRef.current?.querySelector<HTMLInputElement>("input[name=q]")?.focus();
  }, [pending, chat.length, state?.error]);

  return (
    <div>
      {chat.length === 0 && !pending && (
        <section aria-labelledby="start-title">
          <h2 id="start-title" className="mb-2 text-sm font-medium text-mute">Start with one of these</h2>
          <ul aria-label="Instant answers" className="grid grid-cols-2 gap-2.5">
            {CARDS.map(({ id, icon }) => (
              <li key={id} className="flex">
                <button type="button" onClick={() => quick(id)} className="card flex w-full flex-col items-start gap-3 p-3.5 text-left hover:border-accent active:scale-[0.99]">
                  <span className="grid size-9 place-items-center rounded-lg bg-canvas text-accent-text"><Icon name={icon} size={19} /></span>
                  <span className="font-medium leading-snug">{QUICK[id]}</span>
                  <span className="mt-auto text-sm text-mute">{figures[id]}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ol className="space-y-5" aria-live="polite">
        {chat.map((c, i) => (
          <li key={i} className="space-y-3">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-accent-ink">{c.q}</p>
            <p className="card max-w-[94%] whitespace-pre-wrap rounded-tl-md p-3.5"><Typed text={c.a} /></p>
            {!!c.people?.length && <People list={c.people} today={today} />}
          </li>
        ))}
      </ol>
      {pending && (
        <div className="mt-5 space-y-3" role="status">
          {asking && <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-accent-ink">{asking}</p>}
          <p className="card flex w-fit items-center p-3.5 text-mute"><span className="typing-dots" aria-hidden="true"><span /><span /><span /></span><span className="sr-only">Spotter AI is thinking</span></p>
        </div>
      )}
      {state?.error && <p role="alert" className="mt-5 rounded-lg border border-bad/40 px-3 py-2 text-sm text-bad">{state.error}</p>}
      <div ref={endRef} className="h-1 lg:h-4" aria-hidden="true" />

      {/* the question bar stays at the bottom of the screen: just above the phone tabs, or at the bottom of the window on desktop */}
      <div className="fixed inset-x-0 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-20 bg-gradient-to-t from-canvas from-70% to-transparent px-3 pb-2 pt-6 lg:sticky lg:inset-x-auto lg:bottom-0 lg:px-0 lg:pb-4">
        <div className="mx-auto max-w-2xl">
          {chat.length > 0 && (
            <ul aria-label="Instant answers" className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0">
              {CARDS.map(({ id, icon }) => (
                <li key={id} className="shrink-0"><button type="button" disabled={pending} onClick={() => quick(id)} className="btn btn-sm whitespace-nowrap bg-card"><Icon name={icon} size={15} />{QUICK[id]}</button></li>
              ))}
            </ul>
          )}
          <form ref={formRef} action={action} className="flex items-center gap-2 rounded-2xl border border-line bg-card p-1.5 shadow-lg focus-within:border-accent"
            onSubmit={(e) => { const f = new FormData(e.currentTarget), id = String(f.get("quick") ?? ""); setAsking(isQuick(id) ? QUICK[id] : String(f.get("q") ?? "").trim()); }}>
            <input type="hidden" name="quick" defaultValue="" />
            <input name="q" required maxLength={500} autoComplete="off" enterKeyHint="send" aria-label="Your question" autoFocus={focus} readOnly={pending}
              placeholder="Ask about members, fees or money" className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base outline-none focus-visible:outline-none! placeholder:text-mute" />
            <button className="btn btn-primary min-h-11 shrink-0 rounded-xl px-3.5" disabled={pending}><Icon name="arrowup" size={20} /><span className="max-sm:sr-only">Ask</span></button>
          </form>
        </div>
      </div>
    </div>
  );
}

"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Icon from "./Icon";
import { showWithHistory } from "@/lib/dialog-history";

type Prompt = Event & { prompt(): Promise<void> };
type Kind = "ios" | "other";

/** What this browser needs, read after hydration (the server renders nothing). "none" means the app is already installed. */
function kindNow(): Kind | "none" {
  const installed = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (installed) return "none";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "other";
}
const noop = () => () => {};

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The pictures in the iPhone guide: the same shapes Safari draws, so people can match them by eye. */
const ShareGlyph = () => <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" {...stroke}><path d="M12 15V4M8.5 7.5 12 4l3.5 3.5M7 10H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></svg>;
const AddGlyph = () => <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" {...stroke}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8.5v7M8.5 12h7" /></svg>;
const DotsGlyph = () => <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="currentColor"><circle cx="12" cy="5.5" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="12" cy="18.5" r="1.7" /></svg>;

function Step({ n, glyph, title, children }: { n: number; glyph: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-accent-text">{glyph}</span>
      <span className="min-w-0"><span className="block font-medium">{n}. {title}</span><span className="muted block">{children}</span></span>
    </li>
  );
}

/** "Install app": Android and desktop Chrome use the browser's own install prompt; iPhone gets a picture guide, because Safari has no prompt. Hidden once the app is installed. */
export default function InstallButton({ className = "btn btn-sm" }: { className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId(); // the button is in both the phone menu and the desktop sidebar
  const seen = useSyncExternalStore(noop, kindNow, () => "none" as const);
  const [done, setDone] = useState(false);
  const kind = done || seen === "none" ? null : seen;
  const [prompt, setPrompt] = useState<Prompt | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as Prompt); };
    const onInstalled = () => { setDone(true); ref.current?.close(); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (!kind) return null;
  async function click() {
    if (prompt) { const p = prompt; setPrompt(null); await p.prompt(); return; } // the browser shows its own install box
    showWithHistory(ref.current);
  }
  return (
    <>
      <button type="button" className={className} onClick={click} aria-haspopup={prompt ? undefined : "dialog"}><Icon name="download" size={16} />Install app</button>
      <dialog ref={ref} className="sheet" closedby="any" aria-labelledby={title}>
        <div className="p-4">
          <div className="mb-1 flex items-center justify-between">
            <h2 id={title} className="text-lg font-semibold">{kind === "ios" ? "Add to Home Screen" : "Install the app"}</h2>
            <button type="button" className="btn btn-sm" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="x" size={18} /></button>
          </div>
          {kind === "ios" ? (
            <>
              <p className="muted">Open this page in <b>Safari</b> (not inside Instagram or WhatsApp), then:</p>
              <ol className="divide-y divide-line">
                <Step n={1} glyph={<ShareGlyph />} title="Tap the Share button">The square with an arrow, at the bottom of Safari (top right on iPad).</Step>
                <Step n={2} glyph={<AddGlyph />} title="Tap Add to Home Screen">Scroll the list down if you do not see it.</Step>
                <Step n={3} glyph={<Icon name="check" size={26} />} title="Tap Add">The app now sits on your Home Screen like any other app.</Step>
              </ol>
            </>
          ) : (
            <>
              <p className="muted">If the install box did not appear by itself, use the browser menu:</p>
              <ol className="divide-y divide-line">
                <Step n={1} glyph={<DotsGlyph />} title="Open the browser menu">The three dots at the top right of Chrome.</Step>
                <Step n={2} glyph={<Icon name="download" size={26} />} title="Tap Install app">Some phones say <b>Add to Home screen</b> instead.</Step>
                <Step n={3} glyph={<Icon name="check" size={26} />} title="Tap Install">The app now sits with your other apps.</Step>
              </ol>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

"use client";
import { showWithHistory } from "@/lib/dialog-history";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

/** `expr` is the sum so far, like "12 × 5 +", shown above the number; `done` means = was just pressed. */
type S = { shown: string; acc: number | null; op: string | null; fresh: boolean; expr: string; done: boolean };
const START: S = { shown: "0", acc: null, op: null, fresh: true, expr: "", done: false };
const fix = (n: number) => String(Math.round(n * 1e10) / 1e10);
const SYM: Record<string, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

function apply(a: number, op: string, b: number): number {
  return op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : b === 0 ? NaN : a / b;
}

function press(s: S, k: string): S {
  if (/^\d$/.test(k)) return s.done ? { ...START, shown: k, fresh: false } : { ...s, shown: s.fresh || s.shown === "0" ? k : (s.shown.length < 14 ? s.shown + k : s.shown), fresh: false };
  if (k === ".") return s.done || s.fresh ? { ...(s.done ? START : s), shown: "0.", fresh: false } : s.shown.includes(".") ? s : { ...s, shown: s.shown + "." };
  if (k === "C") return START;
  if (k === "B") return s.done ? START : s.fresh || s.shown.length <= 1 ? { ...s, shown: "0", fresh: true } : { ...s, shown: s.shown.slice(0, -1) };
  if (k === "%") return { ...s, shown: fix(Number(s.shown) / 100), fresh: true, ...(s.done ? { expr: "", done: false } : {}) };
  if (["+", "-", "*", "/"].includes(k)) {
    if (s.fresh && s.op && !s.done) return { ...s, op: k, expr: s.expr.slice(0, -1) + SYM[k] }; // changed their mind about the sign
    const cur = Number(s.shown);
    const acc = s.acc !== null && s.op && !s.fresh ? apply(s.acc, s.op, cur) : cur;
    if (Number.isNaN(acc)) return { ...START, shown: "Error" };
    const expr = s.done || !s.expr ? `${fix(cur)} ${SYM[k]}` : `${s.expr} ${fix(cur)} ${SYM[k]}`;
    return { shown: fix(acc), acc, op: k, fresh: true, expr, done: false };
  }
  if (k === "=" && s.acc !== null && s.op) {
    const cur = Number(s.shown), r = apply(s.acc, s.op, cur);
    if (Number.isNaN(r)) return { ...START, shown: "Error", expr: `${s.expr} ${fix(cur)} =` };
    return { shown: fix(r), acc: null, op: null, fresh: true, expr: `${s.expr} ${fix(cur)} =`, done: true };
  }
  return s;
}

const KEYS: [string, string][] = [["C", "C"], ["B", "⌫"], ["%", "%"], ["/", "÷"], ["7", "7"], ["8", "8"], ["9", "9"], ["*", "×"], ["4", "4"], ["5", "5"], ["6", "6"], ["-", "−"], ["1", "1"], ["2", "2"], ["3", "3"], ["+", "+"], ["0", "0"], [".", "."], ["=", "="]];

export default function Calculator() {
  const ref = useRef<HTMLDialogElement>(null);
  const [s, set] = useState<S>(START);

  useEffect(() => {
    const d = ref.current!;
    const onKey = (e: KeyboardEvent) => {
      if (!d.open) return;
      const k = e.key === "Enter" ? "=" : e.key === "Backspace" ? "B" : e.key === "Escape" ? "" : e.key === "c" || e.key === "C" ? "C" : e.key;
      if (/^[\d.+\-*/%=]$/.test(k) || k === "B" || k === "C") { e.preventDefault(); set((p) => press(p, k)); }
    };
    const open = () => showWithHistory(d); // the phone dock's Calculator tab asks for it
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-calculator", open);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("open-calculator", open); };
  }, []);

  return (
    <>
      <button type="button" className="btn btn-sm max-lg:hidden" aria-label="Calculator" title="Calculator" onClick={() => showWithHistory(ref.current)}><Icon name="calc" size={18} /></button>
      <dialog ref={ref} className="sheet drawer" closedby="any" aria-labelledby="calc-title" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h1 id="calc-title" className="text-lg font-semibold">Calculator</h1>
            <button type="button" className="btn btn-sm" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="x" size={18} /></button>
          </div>
          <div className="mb-3 rounded-lg border border-line bg-canvas px-4 py-3 text-right">
            <p aria-label="Calculation so far" className="h-6 overflow-x-auto overflow-y-hidden [scrollbar-width:none] whitespace-nowrap text-base tabular-nums text-mute">{s.expr || "\u00a0"}</p>
            <output aria-live="polite" className="block h-10 overflow-x-auto overflow-y-hidden whitespace-nowrap text-3xl font-semibold leading-10 tabular-nums">{s.shown}</output>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {KEYS.map(([k, label]) => (
              <button key={k} type="button" onClick={() => set((p) => press(p, k))}
                className={`btn min-h-14 text-lg ${k === "0" ? "col-span-2" : ""} ${k === "=" ? "btn-primary" : ""}`}>{label}</button>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}

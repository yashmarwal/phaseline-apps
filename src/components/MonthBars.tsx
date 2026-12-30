import { inr } from "@/lib/format";
import type { MonthTotal } from "@/lib/payments";

/** Money collected each month, oldest first. Plain CSS bars with a text value for every month. */
export default function MonthBars({ months }: { months: MonthTotal[] }) {
  const max = Math.max(1, ...months.map((m) => m.total));
  return (
    <ol className="flex h-32 items-end gap-1.5" aria-label="Money collected each month, oldest first">
      {months.map((m) => (
        <li key={m.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${m.label}: ${inr(m.total)}`}>
          <span className="bar-grow w-full rounded-t bg-accent" style={{ height: `${Math.max(m.total ? 4 : 0, (m.total / max) * 100)}%` }} />
          <span aria-hidden="true" className="whitespace-nowrap text-xs leading-none text-mute"><span className="sm:hidden">{m.label.slice(0, 1)}</span><span className="hidden sm:inline">{m.label.slice(0, 3)}</span></span>
          <span className="sr-only">{m.label} {inr(m.total)}</span>
        </li>
      ))}
    </ol>
  );
}

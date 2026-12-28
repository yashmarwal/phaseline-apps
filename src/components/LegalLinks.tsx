import Link from "next/link";
import { LEGAL_LINKS } from "@/lib/legal";

/** `grid`: a compact two-column block for menus. Otherwise a wrapping row with underlined links. */
export default function LegalLinks({ className = "", grid = false }: { className?: string; grid?: boolean }) {
  return (
    <nav aria-label="Legal" className={`${grid ? "grid grid-cols-2 gap-x-3 gap-y-2 text-xs" : "flex flex-wrap gap-x-4 gap-y-1 text-sm"} text-mute ${className}`}>
      {LEGAL_LINKS.map((l) => <Link prefetch={false} key={l.href} href={l.href} className={grid ? "inline-flex min-h-11 items-center hover:text-ink hover:underline underline-offset-4" : "underline underline-offset-4"}>{l.label}</Link>)}
    </nav>
  );
}

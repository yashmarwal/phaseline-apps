"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Link as L } from "./types";

/** The row of policy pages under the title band; the page you are on is marked. */
export function LegalTabs({ links }: { links: L[] }) {
  const path = usePathname();
  return (
    <nav className="lp-tabs" aria-label="Legal">
      <div className="lp-wrap">
        {links.map((l) => <Link prefetch={false} key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}>{l.label}</Link>)}
      </div>
    </nav>
  );
}

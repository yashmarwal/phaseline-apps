"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import QuickAdd from "./QuickAdd";
import type { NavItem } from "@/lib/nav";

const active = (path: string, i: NavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/"));

export function SideNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {items.map((i) => (
        <Link prefetch={false} key={i.href} href={i.href} aria-current={active(path, i) ? "page" : undefined}
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.95rem] font-medium text-mute hover:bg-canvas aria-[current=page]:bg-accent aria-[current=page]:text-accent-ink">
          <Icon name={i.icon} size={19} />{i.label}
        </Link>
      ))}
    </nav>
  );
}

const tabCls = "tab flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium text-mute active:scale-95";

function Tab({ item, on }: { item: { href: string; label: string; icon: string }; on: boolean }) {
  return (
    <Link href={item.href} aria-current={on ? "page" : undefined} className={`${tabCls} aria-[current=page]:font-semibold aria-[current=page]:text-accent-text`}>
      <span className="relative grid h-8 w-14 place-items-center">
        <span className="tab-pill" aria-hidden="true" />
        <Icon name={item.icon} size={22} />
      </span>
      {item.label}
    </Link>
  );
}

/** Phone dock: the ask / quick-add bar on top, then Overview, Members, Payments and the Calculator.
 *  Everything else lives in the menu button in the header. */
export function TabNav({ items, owner, ai, viewOnly }: { items: NavItem[]; owner: boolean; ai: boolean; viewOnly: boolean }) {
  const path = usePathname();
  return (
    <div className="dock fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      {!viewOnly && <QuickAdd owner={owner} ai={ai} />}
      <nav aria-label="Main" className="grid" style={{ gridTemplateColumns: `repeat(${items.length + 1}, minmax(0, 1fr))` }}>
        {items.map((i) => <Tab key={i.href} item={i} on={active(path, i)} />)}
        <button type="button" aria-haspopup="dialog" className={tabCls} onClick={() => window.dispatchEvent(new Event("open-calculator"))}>
          <span className="relative grid h-8 w-14 place-items-center"><Icon name="calc" size={22} /></span>
          Calculator
        </button>
      </nav>
    </div>
  );
}

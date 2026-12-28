import Link from "next/link";
import Icon from "@/components/Icon";
import SearchBox from "@/components/SearchBox";
import { Avatar, ContactButtons, DueBadge } from "@/components/MemberBits";
import { requireSession } from "@/lib/session";
import { FILTERS, isFilter, listMembers } from "@/lib/members";
import { istDate } from "@/lib/fees-logic";
import { fmtDate, inr } from "@/lib/format";
import { owes } from "@/lib/whatsapp";

export const metadata = { title: "Members" };

export default async function Members({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; n?: string }> }) {
  const s = await requireSession({ view: true });
  const sp = await searchParams;
  const filter = isFilter(sp.filter) ? sp.filter : "all";
  const term = (sp.q ?? "").trim();
  const limit = Math.min(500, Math.max(50, Number(sp.n) || 50)); // 50 at a time keeps the page light; search finds anyone
  const { rows, more } = await listMembers(s.gym.id, { q: term, filter }, limit);
  const today = istDate();
  const href = (f: string, n?: number) => `?${new URLSearchParams({ ...(term ? { q: term } : {}), filter: f, ...(n ? { n: String(n) } : {}) })}`;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="h1">Members</h1>
        <Link prefetch={false} data-write href="/gym/app/members/new" className="btn btn-primary hidden lg:inline-flex"><Icon name="plus" size={18} />Add member</Link>
      </div>

      <SearchBox placeholder="Search by name, number or phone" />

      <nav aria-label="Filter members" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
        {FILTERS.map((f) => (
          <Link prefetch={false} key={f.id} href={href(f.id)} replace aria-current={filter === f.id ? "true" : undefined}
            className="btn btn-sm shrink-0 aria-[current=true]:border-accent aria-[current=true]:bg-accent aria-[current=true]:text-accent-ink">{f.label}</Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          {term || filter !== "all" ? (
            <><p className="font-medium">No members match this.</p><p className="muted mt-1">Try a different name or number, or pick All.</p></>
          ) : (
            <><p className="font-medium">No members yet.</p><p className="muted mt-1">Add your first member with a photo. Fee dates start once you record a payment.</p>
              <Link prefetch={false} data-write href="/gym/app/members/new" className="btn btn-primary mt-4">Add the first member</Link></>
          )}
        </div>
      ) : (
        <>
          {/* phone: cards */}
          <ul className="mt-4 space-y-2 lg:hidden">
            {rows.map((m) => (
              <li key={m.id} className="card flex items-center gap-3 p-3">
                <Link prefetch={false} href={`/gym/app/members/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar id={m.id} v={m.photo_v} name={m.name} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{m.name}</span>
                    <span className="mb-1 block text-xs text-mute">{m.number} · {m.phone}</span>
                    <DueBadge due={m.due_date} status={m.status} today={today} />
                  </span>
                </Link>
                {owes(m, today) && <a href={`/gym/app/members/${m.id}/remind`} target="_blank" rel="noopener noreferrer" className="btn btn-sm !px-2.5 shrink-0" aria-label={`WhatsApp a fee reminder to ${m.name}`}><Icon name="whatsapp" size={20} /></a>}
                <a href={`tel:+91${m.phone}`} className="btn btn-sm !px-2.5 shrink-0" aria-label={`Call ${m.name}`}><Icon name="phone" size={18} /></a>
              </li>
            ))}
          </ul>

          {/* desktop: table */}
          <div className="card relative mt-4 hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-mute">
                <tr><th scope="col" className="px-4 py-3 font-medium">Member</th><th scope="col" className="px-4 py-3 font-medium">Number</th><th scope="col" className="px-4 py-3 font-medium">Phone</th><th scope="col" className="px-4 py-3 font-medium">Plan</th><th scope="col" className="px-4 py-3 text-right font-medium">Last amount</th><th scope="col" className="px-4 py-3 font-medium">Fee status</th><th scope="col" className="px-4 py-3 font-medium">Joined</th><th scope="col" className="px-4 py-3"><span className="sr-only">Contact</span></th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((m) => (
                  <tr key={m.id} className="hover:bg-canvas">
                    <td className="px-4 py-2.5"><Link prefetch={false} href={`/gym/app/members/${m.id}`} className="flex items-center gap-3 font-medium"><Avatar id={m.id} v={m.photo_v} name={m.name} size={36} /><span className="min-w-0 max-w-[24ch] truncate">{m.name}</span></Link></td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-mute">{m.number}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{m.phone}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">{m.plan ?? "-"}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">{inr(m.last_amount)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5"><DueBadge due={m.due_date} status={m.status} today={today} /></td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-mute">{fmtDate(m.joined_at)}</td>
                    <td className="px-4 py-2.5"><div className="flex justify-end"><ContactButtons phone={m.phone} name={m.name} remindId={owes(m, today) ? m.id : null} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {more && (
            <p className="mt-3 flex flex-wrap items-center gap-3">
              <span className="muted">Showing {rows.length} members.</span>
              {limit < 500 ? <Link prefetch={false} href={href(filter, limit + 50)} replace scroll={false} className="btn btn-sm">Show 50 more</Link> : <span className="muted">Search to find anyone else.</span>}
            </p>
          )}
        </>
      )}

    </div>
  );
}

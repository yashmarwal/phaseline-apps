import Link from "next/link";
import { Avatar, ContactButtons } from "./MemberBits";

/** One person who needs the owner's attention, with the ways to reach them. */
export default function AlertRow({ id, v, name, number, phone, detail, pay = true, remind = false }: { id: string; v: number; name: string; number: string; phone: string; detail: React.ReactNode; pay?: boolean; remind?: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-3 p-3">
      <Link prefetch={false} href={`/gym/app/members/${id}`} className="flex min-w-0 flex-1 basis-48 items-center gap-3">
        <Avatar id={id} v={v} name={name} />
        <span className="min-w-0"><span className="block truncate font-medium">{name}</span><span className="block text-sm text-mute">{number} · {detail}</span></span>
      </Link>
      <span className="flex gap-2">
        <ContactButtons phone={phone} name={name} remindId={remind ? id : null} />
        {pay && <Link prefetch={false} data-write href={`/gym/app/members/${id}?pay=1`} className="btn btn-sm">Record payment</Link>}
      </span>
    </li>
  );
}

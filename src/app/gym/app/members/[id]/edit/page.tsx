import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getMember } from "@/lib/members";
import { istDate } from "@/lib/fees-logic";
import MemberForm from "../../MemberForm";

export const metadata = { title: "Edit member" };

export default async function EditMember({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const m = await getMember(s.gym.id, (await params).id);
  if (!m) notFound();
  return (
    <div>
      <Link prefetch={false} href={`/gym/app/members/${m.id}`} className="muted underline underline-offset-4">{m.name}</Link>
      <h1 className="h1 mb-6 mt-2">Edit member</h1>
      <MemberForm member={m} planMonths={s.gym.planMonths} today={istDate()} />
    </div>
  );
}

import Link from "next/link";
import { requireSession } from "@/lib/session";
import { one } from "@/lib/db";
import { istDate } from "@/lib/fees-logic";
import { countMembers, MEMBER_LIMIT_MESSAGE, MAX_MEMBERS } from "@/lib/members";
import MemberForm from "../MemberForm";

export const metadata = { title: "Add member" };

export default async function NewMember({ searchParams }: { searchParams: Promise<{ trial?: string }> }) {
  const s = await requireSession();
  const { trial } = await searchParams;
  const t = trial && /^[0-9a-f-]{36}$/.test(trial)
    ? await one<{ id: string; name: string; phone: string; email: string | null }>("select id, name, phone, email from trials where gym_id = $1 and id = $2 and status = 'new'", [s.gym.id, trial])
    : null;
  const full = (await countMembers(s.gym.id)) >= MAX_MEMBERS;
  return (
    <div>
      <Link prefetch={false} href="/gym/app/members" className="muted underline underline-offset-4">Members</Link>
      <h1 className="h1 mb-6 mt-2">{t ? `Make ${t.name} a member` : "Add a member"}</h1>
      {full ? <p role="alert" className="card p-4">{MEMBER_LIMIT_MESSAGE}</p> : <MemberForm planMonths={s.gym.planMonths} today={istDate()} prefill={t ? { trialId: t.id, name: t.name, phone: t.phone, email: t.email } : undefined} />}
    </div>
  );
}

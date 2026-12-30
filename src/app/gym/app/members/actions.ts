"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, one } from "@/lib/db";
import { audit } from "@/lib/audit";
import { readImage } from "@/lib/image";
import { requireOwner, requireSession } from "@/lib/session";
import { insertMember, MemberLimitError } from "@/lib/members";
import { isRealDate, istDate, normalizePhone, parseAmount } from "@/lib/fees-logic";

/** dup: another member already has this mobile number. The form shows who, and lets the owner go ahead anyway (families do share a number). */
export type MemberFormState = { error?: string; dup?: { id: string; name: string; number: string } } | undefined;

const PLANS = ["Monthly", "Quarterly", "Half-Yearly", "Annual"];
const DATE = { test: isRealDate }; // a real calendar date, so 2026-02-31 is refused with a message, not a crash
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").replace(/\u0000/g, "").trim().slice(0, max) || null;

function parse(f: FormData): { error: string } | { v: Record<string, any> } {
  const name = text(f, "name", 80);
  const phone = normalizePhone(f.get("phone"));
  const email = text(f, "email", 120);
  const dob = text(f, "dob", 10);
  const joined = text(f, "joined_at", 10);
  const due = text(f, "due_date", 10);
  const plan = text(f, "plan", 20);
  const amountRaw = String(f.get("last_amount") ?? "").trim();
  const amount = amountRaw ? parseAmount(amountRaw) : null;
  const today = istDate();

  if (!name) return { error: "Enter the member's name." };
  if (!phone) return { error: "Enter a 10 digit mobile number." };
  if (email && !EMAIL.test(email)) return { error: "That email address does not look right." };
  if (dob && (!DATE.test(dob) || dob > today)) return { error: "Date of birth must be a date in the past." };
  if (joined && (!DATE.test(joined) || joined > today)) return { error: "Joined date cannot be in the future." };
  if (due && !DATE.test(due)) return { error: "Enter the due date as a date." };
  if (plan && !PLANS.includes(plan)) return { error: "Pick one of the plans." };
  if (amountRaw && amount === null) return { error: "Amount must be a whole number of rupees, like 1500." };

  return { v: { name, phone, email, dob, address: text(f, "address", 300), notes: text(f, "notes", 1000), joined_at: joined, due_date: due, plan, last_amount: amount } };
}

export async function saveMember(_: MemberFormState, f: FormData): Promise<MemberFormState> {
  const s = await requireSession();
  const id = String(f.get("id") ?? "");
  const p = parse(f);
  if ("error" in p) return p;

  let photo: Awaited<ReturnType<typeof readImage>> = null;
  let thumb: Buffer | null = null;
  try { photo = await readImage(f.get("photo")); thumb = (await readImage(f.get("photo_thumb"), 20 * 1024))?.buf ?? null; } catch (e) { return { error: (e as Error).message }; }

  // the same mobile number twice usually means the same person is being added again, so ask first (one tap to carry on, because families share a number)
  if (f.get("confirm_dup") !== "1") {
    const own = id ? await one<{ phone: string }>("select phone from members where gym_id = $1 and id = $2", [s.gym.id, id]) : null;
    if (!own || own.phone !== p.v.phone) {
      const other = await one<{ id: string; name: string; number: string }>("select id, name, number from members where gym_id = $1 and phone = $2 and id <> $3 order by joined_at desc limit 1", [s.gym.id, p.v.phone, id || "00000000-0000-0000-0000-000000000000"]);
      if (other) return { error: `${other.name} (${other.number}) already has this mobile number. Are you adding the same person twice?`, dup: other };
    }
  }

  if (!id) {
    if (!photo) return { error: "Add the member's photo. Take one with the camera or upload one." };
    let newId: string;
    try { newId = await insertMember(s.gym.id, p.v, photo, thumb); } catch (e) { if (e instanceof MemberLimitError) return { error: e.message }; throw e; }
    const trialId = String(f.get("trial_id") ?? "");
    if (trialId) await q("update trials set status='converted', converted_at=now(), member_id=$3 where gym_id=$1 and id=$2", [s.gym.id, trialId, newId]);
    await audit(s, "member.create", { id: newId, name: p.v.name, ...(trialId && { trial: trialId }) });
    revalidatePath("/gym/app/trials");
    revalidatePath("/gym/app/members");
    redirect(`/gym/app/members/${newId}`);
  }

  const number = text(f, "number", 20);
  const status = String(f.get("status") ?? "active");
  if (!number) return { error: "The member number cannot be empty." };
  if (!["active", "paused", "left"].includes(status)) return { error: "Pick a status." };
  if (await one("select 1 from members where gym_id = $1 and number = $2 and id <> $3", [s.gym.id, number, id])) return { error: `The number ${number} already belongs to another member.` };

  const v = p.v;
  const r = await q(
    `update members set number=$3, name=$4, phone=$5, email=$6, dob=$7, address=$8, notes=$9, plan=$10, last_amount=$11, due_date=$12,
       joined_at=coalesce($13, joined_at), status=$14,
       photo = coalesce($15, photo), photo_type = case when $15::bytea is null then photo_type else $16 end,
       photo_v = case when $15::bytea is null then photo_v else photo_v + 1 end,
       thumb = case when $15::bytea is null then thumb else $17 end
     where gym_id=$1 and id=$2 returning id`,
    [s.gym.id, id, number, v.name, v.phone, v.email, v.dob, v.address, v.notes, v.plan, v.last_amount, v.due_date, v.joined_at, status, photo?.buf ?? null, photo?.type ?? null, thumb],
  );
  if (!r.length) return { error: "That member could not be found." };
  await audit(s, "member.update", { id, number, name: v.name });
  revalidatePath("/gym/app/members");
  redirect(`/gym/app/members/${id}`);
}

export async function setMemberStatus(f: FormData) {
  const s = await requireSession();
  const id = String(f.get("id") ?? "");
  const status = String(f.get("status") ?? "");
  if (!["active", "paused", "left"].includes(status)) return;
  const r = await q<{ name: string; number: string }>("update members set status=$3 where gym_id=$1 and id=$2 returning name, number", [s.gym.id, id, status]);
  if (r.length) await audit(s, "member.status", { id, status, name: r[0].name, number: r[0].number });
  revalidatePath(`/gym/app/members/${id}`);
  revalidatePath("/gym/app/members");
}

/** Permanent. The member's payments go with them (their share of past revenue disappears), and their free-trial request, if any, loses the link. */
export async function deleteMember(f: FormData) {
  const s = await requireOwner();
  const id = String(f.get("id") ?? "");
  const r = await q<{ name: string; number: string }>("delete from members where gym_id = $1 and id = $2 returning name, number", [s.gym.id, id]);
  if (r.length) await audit(s, "member.delete", { name: r[0].name, number: r[0].number }); // no phone or address in the log
  revalidatePath("/gym/app", "layout");
  redirect(f.get("back") === "alerts" ? "/gym/app/alerts" : "/gym/app/members");
}

/** "Keep" on an old unpaid member: do not ask again for 3 months. */
export async function keepMember(f: FormData) {
  const s = await requireOwner();
  const id = String(f.get("id") ?? "");
  await q("update members set keep_until = ($3::date + 90) where gym_id = $1 and id = $2", [s.gym.id, id, istDate()]);
  revalidatePath("/gym/app/alerts");
}

"use server";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { one } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { deletePayment, recordPayment, updatePayment } from "@/lib/payments";
import { isMonths, parseAmount } from "@/lib/fees-logic";

export type PayState = { error?: string; ok?: boolean; duplicate?: boolean; nextDue?: string | null } | undefined;
const METHODS = ["upi", "cash", "manual"];

const paymentMember = async (gymId: string, id: string) => (await one<{ label: string }>("select m.number || ' ' || m.name label from payments p join members m on m.id = p.member_id where p.gym_id = $1 and p.id = $2", [gymId, id]))?.label;

function refresh(memberId?: string) {
  revalidatePath("/gym/app/payments");
  revalidatePath("/gym/app/members");
  revalidatePath("/gym/app");
  if (memberId) revalidatePath(`/gym/app/members/${memberId}`);
}

export async function recordPaymentAction(_: PayState, f: FormData): Promise<PayState> {
  const s = await requireSession();
  const memberId = String(f.get("memberId") ?? "");
  const amount = parseAmount(f.get("amount"));
  const method = String(f.get("method") ?? "");
  const months = Number(f.get("months"));
  if (amount === null) return { error: "Enter the amount in whole rupees, like 1500." };
  if (!METHODS.includes(method)) return { error: "Pick how it was paid." };
  if (!isMonths(months)) return { error: "Pick how many months this payment covers." };
  let who: { label: string } | null = null;
  if (!/^[0-9a-f-]{36}$/i.test(memberId) || !(who = await one<{ label: string }>("select number || ' ' || name label from members where gym_id = $1 and id = $2", [s.gym.id, memberId]))) return { error: "That member could not be found." };

  const r = await recordPayment(s.gym.id, s.user.id, { memberId, amount, method, months });
  if (!r.duplicate) await audit(s, "payment.record", { member: who?.label, memberId, amount, method, months, nextDue: r.nextDue });
  refresh(memberId);
  return { ok: true, duplicate: r.duplicate, nextDue: r.nextDue };
}

export async function updatePaymentAction(_: PayState, f: FormData): Promise<PayState> {
  const s = await requireSession();
  if (s.user.role !== "owner") return { error: "Only the owner can change a payment." };
  const id = String(f.get("id") ?? "");
  const amount = parseAmount(f.get("amount"));
  const method = String(f.get("method") ?? "");
  if (amount === null) return { error: "Enter the amount in whole rupees." };
  if (!METHODS.includes(method)) return { error: "Pick how it was paid." };
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "That payment could not be found." };
  const member = await paymentMember(s.gym.id, id);
  if (!(await updatePayment(s.gym.id, id, amount, method))) return { error: "That payment could not be found." };
  await audit(s, "payment.update", { member, id, amount, method });
  refresh(String(f.get("memberId") ?? ""));
  return { ok: true };
}

export async function deletePaymentAction(f: FormData) {
  const s = await requireSession();
  if (s.user.role !== "owner") return;
  const id = String(f.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const p = await one<{ label: string; amount: number }>("select m.number || ' ' || m.name label, p.amount from payments p join members m on m.id = p.member_id where p.gym_id = $1 and p.id = $2", [s.gym.id, id]);
  if (await deletePayment(s.gym.id, id)) await audit(s, "payment.delete", { member: p?.label, amount: p?.amount, id });
  refresh(String(f.get("memberId") ?? ""));
}

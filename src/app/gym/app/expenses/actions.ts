"use server";
import { revalidatePath } from "next/cache";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireOwner } from "@/lib/session";
import { CATEGORIES } from "@/lib/expenses";
import { isRealDate, istDate, parseAmount } from "@/lib/fees-logic";

export type ExpenseState = { error?: string; ok?: boolean } | undefined;

export async function addExpense(_: ExpenseState, f: FormData): Promise<ExpenseState> {
  const s = await requireOwner();
  const date = String(f.get("spent_on") ?? "");
  const category = String(f.get("category") ?? "");
  const amount = parseAmount(f.get("amount"));
  const note = String(f.get("note") ?? "").trim().slice(0, 200) || null;
  if (!isRealDate(date) || date > istDate()) return { error: "Pick the date it was spent. It cannot be in the future." };
  if (!CATEGORIES.includes(category)) return { error: "Pick a category." };
  if (amount === null) return { error: "Enter the amount in whole rupees, like 12000." };
  await q("insert into expenses (gym_id, spent_on, category, note, amount, created_by) values ($1,$2,$3,$4,$5,$6)", [s.gym.id, date, category, note, amount, s.user.id]);
  await audit(s, "expense.add", { category, amount, date });
  revalidatePath("/gym/app/expenses");
  revalidatePath("/gym/app/reports");
  return { ok: true };
}

export async function deleteExpense(f: FormData) {
  const s = await requireOwner();
  const id = String(f.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const r = await q<{ category: string; amount: number }>("delete from expenses where gym_id = $1 and id = $2 returning category, amount", [s.gym.id, id]);
  if (r.length) await audit(s, "expense.delete", r[0]);
  revalidatePath("/gym/app/expenses");
  revalidatePath("/gym/app/reports");
}

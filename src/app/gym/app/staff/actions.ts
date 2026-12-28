"use server";
import { revalidatePath } from "next/cache";
import { hashPassword } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireOwner } from "@/lib/session";

export type StaffState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f-]{36}$/i;

export async function addStaff(_: StaffState, f: FormData): Promise<StaffState> {
  const s = await requireOwner();
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const password = String(f.get("password") ?? "");
  const values = { name, email };
  if (!name) return { error: "Enter the staff member's name.", values };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address.", values };
  if (password.length < 8) return { error: "The password must be at least 8 characters.", values };
  if (await one("select 1 from users where email = $1", [email])) return { error: "Someone already uses this email address.", values };
  try {
    await q("insert into users (gym_id, email, name, password_hash, role) values ($1,$2,$3,$4,'front_desk')", [s.gym.id, email, name, await hashPassword(password)]);
  } catch (e: any) {
    if (e?.code === "23505") return { error: "Someone already uses this email address.", values };
    throw e;
  }
  await audit(s, "staff.add", { name, email });
  revalidatePath("/gym/app/staff");
  return { ok: `${name} can now log in with ${email}.` };
}

export async function removeStaff(f: FormData) {
  const s = await requireOwner();
  const id = String(f.get("id") ?? "");
  if (!UUID.test(id)) return;
  // only front desk accounts of this gym: never an owner, never yourself
  const r = await q<{ name: string }>("delete from users where gym_id = $1 and id = $2 and role = 'front_desk' returning name", [s.gym.id, id]);
  if (r.length) await audit(s, "staff.remove", { name: r[0].name });
  revalidatePath("/gym/app/staff");
}

export async function resetStaffPassword(_: StaffState, f: FormData): Promise<StaffState> {
  const s = await requireOwner();
  const id = String(f.get("id") ?? "");
  const password = String(f.get("password") ?? "");
  if (!UUID.test(id)) return { error: "That staff member could not be found." };
  if (password.length < 8) return { error: "The password must be at least 8 characters." };
  const r = await q<{ name: string }>("update users set password_hash = $3, session_v = session_v + 1 where gym_id = $1 and id = $2 and role = 'front_desk' returning name", [s.gym.id, id, await hashPassword(password)]);
  if (!r.length) return { error: "That staff member could not be found." };
  await audit(s, "staff.password", { name: r[0].name });
  return { ok: `New password saved for ${r[0].name}.` };
}

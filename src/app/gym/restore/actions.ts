"use server";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireSession } from "@/lib/session";

/** Owner only. The gym comes back exactly as it was; the subscription was cancelled, so they subscribe again from Billing. */
export async function restoreAccount() {
  const s = await requireSession({ allowDisabled: true, allowLocked: true });
  if (s.user.role !== "owner" || !s.gym.deletion) redirect("/gym/app");
  await q("update gyms set deletion_requested_at = null where id = $1", [s.gym.id]);
  await audit(s, "account.restored", {});
  redirect("/gym/app");
}

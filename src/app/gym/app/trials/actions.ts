"use server";
import { revalidatePath } from "next/cache";
import { q } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireOwner, requireSession } from "@/lib/session";

// Removing a request frees the phone number, so the person can ask again later.
export async function removeTrial(f: FormData) {
  const s = await requireSession();
  const id = String(f.get("id") ?? "");
  const r = await q("delete from trials where gym_id = $1 and id = $2 and status = 'new' returning name", [s.gym.id, id]);
  if (r.length) await audit(s, "trial.remove", { id });
  revalidatePath("/gym/app/trials");
  revalidatePath("/gym/app");
}

/** "Keep" on an old request: it is not deleted automatically. */
export async function keepTrial(f: FormData) {
  const s = await requireOwner();
  await q("update trials set kept = true where gym_id = $1 and id = $2", [s.gym.id, String(f.get("id") ?? "")]);
  revalidatePath("/gym/app/trials");
}

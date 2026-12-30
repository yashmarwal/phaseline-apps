"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { one, q } from "@/lib/db";
import { verifyPassword } from "@/lib/auth";
import { allow } from "@/lib/ratelimit";
import { emailOwners } from "@/lib/mail";
import { cancelNow, dataFiles } from "@/lib/lifecycle";
import { accountEraseOn } from "@/lib/lifecycle-logic";
import { fmtDate } from "@/lib/format";
import { audit } from "@/lib/audit";
import { readImage } from "@/lib/image";
import { requireOwner } from "@/lib/session";
import { PRESETS, isHex } from "@/lib/theme";
import { isMonths, istDate } from "@/lib/fees-logic";

export type SettingsState = { error?: string; ok?: boolean } | undefined;

const GST = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export async function saveSettings(_: SettingsState, f: FormData): Promise<SettingsState> {
  const s = await requireOwner();
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  const address = String(f.get("address") ?? "").trim().slice(0, 300) || null;
  const timings = String(f.get("timings") ?? "").trim().slice(0, 120) || null;
  const gst = String(f.get("gst") ?? "").trim().toUpperCase() || null;
  const theme = String(f.get("theme") ?? "");
  const accentRaw = String(f.get("accent") ?? "");
  const accent = f.get("useCustom") === "on" && isHex(accentRaw) ? accentRaw.toLowerCase() : null;
  const months = f.getAll("months").map(Number).filter(isMonths).sort((a, b) => a - b);

  // a price is optional per plan length; only the lengths on offer keep one
  const prices: Record<string, number> = {};
  for (const m of months) {
    const raw = String(f.get(`price_${m}`) ?? "").replace(/[,\s₹]/g, "");
    if (!raw) continue;
    const n = Number(raw);
    if (!Number.isInteger(n) || n <= 0 || n > 1_000_000) return { error: `Price for ${m === 1 ? "Monthly" : m === 3 ? "Quarterly" : m === 6 ? "Half-Yearly" : "Annual"} must be a whole number of rupees, like 1500.` };
    prices[String(m)] = n;
  }

  if (name.length < 2) return { error: "Enter your gym's name." };
  if (gst && !GST.test(gst)) return { error: "That GST number does not look right. It has 15 letters and digits, or leave it empty." };
  if (months.length === 0) return { error: "Offer at least one plan length." };
  if (!PRESETS.some((p) => p.id === theme)) return { error: "Pick one of the themes." };

  let logo: Awaited<ReturnType<typeof readImage>> = null;
  try {
    logo = await readImage(f.get("logo"), 200 * 1024);
  } catch (e) {
    return { error: (e as Error).message };
  }

  await q(
    `update gyms set name=$2, address=$3, timings=$4, gst_number=$5, plan_months=$6, theme=$7, accent=$8, plan_prices=$11::jsonb,
       logo = coalesce($9, logo), logo_type = case when $9::bytea is null then logo_type else $10 end,
       logo_v = case when $9::bytea is null then logo_v else logo_v + 1 end where id=$1`,
    [s.gym.id, name, address, timings, gst, months, theme, accent, logo?.buf ?? null, logo?.type ?? null, JSON.stringify(prices)],
  );
  await audit(s, "settings.update", { theme, months, prices });
  revalidatePath("/gym/app", "layout");
  return { ok: true };
}

/** Spotter AI questions help Phaseline improve Spotter AI (names and numbers are masked first). The owner can switch it off. */
export async function setShareQuestions(f: FormData) {
  const s = await requireOwner({ allowLocked: true });
  const on = f.get("share") === "on";
  await q("update gyms set share_questions = $2 where id = $1", [s.gym.id, on]);
  await audit(s, "settings.share_questions", { on });
  revalidatePath("/gym/app/settings");
}

export type DeleteState = { error?: string } | undefined;

/**
 * "Delete my account": the subscription is cancelled right now, all data is emailed to the owner, and the gym is switched off for 30 days.
 * The owner can restore it by logging in during that time; the daily job emails once more the day before and then erases everything.
 */
export async function deleteAccount(_: DeleteState, f: FormData): Promise<DeleteState> {
  const s = await requireOwner({ allowLocked: true });
  if (!(await allow(`delete-account:${s.user.id}`, 5, 900))) return { error: "Too many tries. Wait 15 minutes and try again." };
  if (String(f.get("name") ?? "").trim().toLowerCase() !== s.gym.name.trim().toLowerCase()) return { error: `Type the gym's name exactly as it is shown: ${s.gym.name}` };
  const u = await one<{ password_hash: string }>("select password_hash from users where id = $1", [s.user.id]);
  if (!u || !(await verifyPassword(String(f.get("password") ?? ""), u.password_hash))) return { error: "That password is not right." };

  const g = await one<{ rz_subscription_id: string | null; rz_status: string }>("select rz_subscription_id, rz_status from gyms where id = $1", [s.gym.id]);
  if (g && ["active", "authenticated", "pending", "paused", "halted"].includes(g.rz_status) && !(await cancelNow(g.rz_subscription_id)))
    return { error: "We could not cancel your subscription just now, so nothing was deleted. Please try again in a minute." };
  await q("update gyms set deletion_requested_at = now() where id = $1 and deletion_requested_at is null", [s.gym.id]);
  await audit(s, "account.delete_requested", {});
  const erase = accountEraseOn(istDate());
  await emailOwners(s.gym.id, `${s.gym.name}: your account is switched off`,
    `You asked us to delete the ${s.gym.name} account.\n\nThe subscription is cancelled. The gym is switched off now and everything in it is permanently deleted on ${fmtDate(erase)}. All your data is attached as CSV files, which open in Excel or Google Sheets.\n\nIf you change your mind, log in before ${fmtDate(erase)} and press Restore. You will need to subscribe again. We email you once more the day before the deletion.`,
    await dataFiles(s.gym.id, "all-data"));
  revalidatePath("/gym", "layout");
  redirect("/gym/restore");
}

import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, readSession } from "@/lib/auth";
import { one } from "@/lib/db";
import { billingOn } from "@/lib/razorpay";
import { hasAccess, GRACE_DAYS } from "@/lib/billing-logic";
import { eraseOn, viewOnlyFrom } from "@/lib/lifecycle-logic";

export type Role = "owner" | "front_desk";
export type Session = {
  user: { id: string; name: string; email: string; role: Role };
  gym: { id: string; slug: string; name: string; theme: string; accent: string | null; prefix: string; planMonths: number[]; planPrices: Record<string, number>; hasLogo: boolean; logoV: number;
    /** on: billing is switched on. access: this gym may use the app. status/end come from Razorpay. */
    billing: { on: boolean; access: boolean; status: string; end: Date | null; ending: boolean;
      /** view-only since (or from) this day, and the day all the gym's data is erased if nothing is paid; null when no clock runs */
      since: string | null; eraseOn: string | null;
      /** set while the paid period is over but the grace days are not: the app turns view-only at this moment */
      graceUntil: Date | null };
    /** set when the owner asked to delete the account: the gym is switched off until it is erased or restored */
    deletion: Date | null;
    shareQuestions: boolean;
  };
};

function billing(r: any): Session["gym"]["billing"] {
  const on = billingOn(), now = new Date();
  const access = !on || hasAccess(r.rz_status, r.rz_current_end, now, r.rz_ending);
  const since = on ? viewOnlyFrom({ status: r.rz_status, end: r.rz_current_end, ending: r.rz_ending, createdAt: r.gcreated }) : null;
  const end: Date | null = r.rz_current_end;
  const graceUntil = on && access && end && now >= end ? new Date(end.getTime() + GRACE_DAYS * 86_400_000) : null;
  return { on, access, status: r.rz_status, end, ending: r.rz_ending, since, eraseOn: since ? eraseOn(since) : null, graceUntil };
}

// One lookup per request. The user row is read every time so a removed staff member loses access at once.
export const getSession = cache(async (): Promise<Session | null> => {
  const tok = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!tok) return null;
  const r = await one<any>(
    `select u.id, u.name, u.email, u.role, u.session_v, g.id gid, g.slug, g.name gname, g.theme, g.accent, g.member_prefix, g.plan_months, g.plan_prices, (g.logo is not null) has_logo, g.logo_v, g.rz_status, g.rz_current_end, g.rz_ending, g.created_at gcreated, g.deletion_requested_at, g.share_questions
       from users u join gyms g on g.id = u.gym_id where u.id = $1`,
    [tok.userId],
  );
  if (!r || r.session_v !== tok.version) return null; // removed, or the password was reset since this session began
  return {
    user: { id: r.id, name: r.name, email: r.email, role: r.role },
    gym: { id: r.gid, slug: r.slug, name: r.gname, theme: r.theme, accent: r.accent, prefix: r.member_prefix, planMonths: r.plan_months, planPrices: r.plan_prices ?? {}, hasLogo: r.has_logo, logoV: r.logo_v,
      billing: billing(r),
      deletion: r.deletion_requested_at, shareQuestions: r.share_questions },
  };
});

/**
 * Every page and action goes through this.
 * - A gym whose owner asked to delete the account is sent to the restore page (allowDisabled is for that page only).
 * - When billing is on and the subscription has lapsed the app is view-only: pages marked `view` still open, but anything that
 *   changes data (every action) sends the person to the billing page instead. allowLocked is for the billing page and layout.
 */
export async function requireSession(opts?: { allowLocked?: boolean; view?: boolean; allowDisabled?: boolean }): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/gym/login");
  if (s.gym.deletion && !opts?.allowDisabled) redirect("/gym/restore");
  // view-only needs something to look at: a gym that never paid goes straight to billing
  if (!opts?.allowLocked && !s.gym.billing.access && !(opts?.view && s.gym.billing.end)) redirect("/gym/app/billing");
  return s;
}

/** Owner-only pages and actions. Front desk is sent back to the overview. */
export async function requireOwner(opts?: { allowLocked?: boolean; view?: boolean; allowDisabled?: boolean }): Promise<Session> {
  const s = await requireSession(opts);
  if (s.user.role !== "owner") redirect("/gym/app");
  return s;
}

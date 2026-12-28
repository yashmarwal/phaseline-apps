"use server";
import { headers } from "next/headers";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { one, q } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { emailOwners } from "@/lib/mail";
import { pushOwners } from "@/lib/push";
import { normalizePhone } from "@/lib/fees-logic";
import { SHIFTS } from "./shifts";

export type TrialState = { error?: string; done?: boolean; values?: Record<string, string> } | undefined;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function submitTrial(slug: string, _: TrialState, f: FormData): Promise<TrialState> {
  const values = { name: String(f.get("name") ?? ""), phone: String(f.get("phone") ?? ""), email: String(f.get("email") ?? ""), shift: String(f.get("shift") ?? "") };
  const fail = (error: string): TrialState => ({ error, values });

  // bots fill the hidden field; pretend it worked
  if (String(f.get("website") ?? "")) return { done: true };

  const name = values.name.trim().slice(0, 80);
  const phone = normalizePhone(values.phone);
  const email = values.email.trim().toLowerCase().slice(0, 120) || null;
  if (name.length < 2) return fail("Please enter your name.");
  if (!phone) return fail("Please enter your 10 digit mobile number.");
  if (email && !EMAIL.test(email)) return fail("That email address does not look right. You can also leave it empty.");
  if (!SHIFTS.includes(values.shift)) return fail("Please pick the time you would like to come.");

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!(await allow(`trial:${ip}`, 8, 3600))) return fail("Too many requests from this network. Please try again later.");

  const g = await one<{ id: string; name: string }>("select id, name from gyms where slug = $1 and deletion_requested_at is null", [slug]);
  if (!g) return fail("This gym page is no longer available.");

  if (await one("select 1 from members where gym_id = $1 and phone = $2 and status <> 'left'", [g.id, phone])) return fail("This number is already registered as a member here.");

  const r = await q("insert into trials (gym_id, name, phone, email, shift) values ($1,$2,$3,$4,$5) on conflict (gym_id, phone) do nothing returning id", [g.id, name, phone, email, values.shift]);
  if (!r.length) return fail("You have already asked for a free trial with this number. The gym will contact you.");

  revalidatePath("/gym/app/trials");
  revalidatePath("/gym/app");
  after(() => emailOwners(g.id, `New free trial request: ${name}`, `${name} asked for a free trial at ${g.name}.\n\nMobile: ${phone}\nEmail: ${email ?? "not given"}\nPreferred time: ${values.shift}\n\nOpen the Trials list in your app to follow up.`));
  after(() => pushOwners(g.id, { title: `New free trial request`, body: `${name} wants to try ${g.name}. Preferred time: ${values.shift}.`, url: "/gym/app/trials" }));
  return { done: true };
}

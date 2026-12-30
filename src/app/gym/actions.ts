"use server";
import { RESERVED, cleanLabel } from "@/lib/gym-host";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { LOGIN_PENDING_COOKIE, PENDING_COOKIE, SESSION_COOKIE, SESSION_DAYS, hashPassword, readPending, signPending, signSession, verifyPassword } from "@/lib/auth";
import { one, tx } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { sendEmail } from "@/lib/mail";
import { otpEmail } from "@/lib/mail-html";

export type FormState = { error?: string; values?: Record<string, string> } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function startSession(userId: string, version = 1) {
  (await cookies()).set(SESSION_COOKIE, signSession(userId, version), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

const ip = async () => (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";

function slugify(name: string): string {
  return name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "gym"; // it becomes part of a web address, so no trailing hyphen
}

export async function signup(_: FormState, f: FormData): Promise<FormState> {
  const values = { gymName: String(f.get("gymName") ?? ""), name: String(f.get("name") ?? ""), email: String(f.get("email") ?? "") };
  const fail = (error: string): FormState => ({ error, values });
  const gymName = String(f.get("gymName") ?? "").trim().slice(0, 80);
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const password = String(f.get("password") ?? "");
  const prefix = String(f.get("prefix") ?? "").trim().toUpperCase();

  if (gymName.length < 2) return fail("Enter your gym's name.");
  if (!name) return fail("Enter your name.");
  if (!EMAIL.test(email)) return fail("Enter a valid email address.");
  if (password.length < 8) return fail("Password must be at least 8 characters.");
  if (!/^[A-Z]{2,5}$/.test(prefix)) return fail("Member number prefix must be 2 to 5 letters, like FF.");
  if (f.get("consent") !== "on") return fail("Please confirm you will take members' consent before saving their photo.");
  if (!(await allow(`signup:${await ip()}`, 10, 3600))) return fail("Too many sign-ups from this network. Try again in an hour.");

  if (await one("select 1 from users where email = $1", [email])) return fail("An account with this email already exists. Log in instead.");

  if (!(await allow(`otpsend:${email}`, 5, 3600))) return fail("Too many codes sent to this email. Try again in an hour."); // same cap as the resend button, so one address cannot be flooded

  const hash = await hashPassword(password);
  const err = await sendCode(email, { gymName, name, prefix, hash });
  if (err) return fail(err);
  (await cookies()).set(PENDING_COOKIE, email, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/gym", maxAge: 600 });
  redirect("/gym/signup/verify");
}

const codeHash = (email: string, code: string) => sha(`${email}:${code}`);

/** Emails a fresh 6-digit code and keeps only its hash. Returns an error message, or null when it went out. */
async function sendCode(email: string, p: { gymName: string; name: string; prefix: string; hash: string }): Promise<string | null> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await one(
    `insert into signup_otps (email, gym_name, owner_name, member_prefix, password_hash, code_hash, expires_at)
     values ($1,$2,$3,$4,$5,$6, now() + interval '10 minutes')
     on conflict (email) do update set gym_name = $2, owner_name = $3, member_prefix = $4, password_hash = $5, code_hash = $6,
       attempts = 0, expires_at = now() + interval '10 minutes', sent_at = now()`,
    [email, p.gymName, p.name, p.prefix, p.hash, codeHash(email, code)],
  );
  const m = otpEmail({ name: p.name, code, what: `to create ${p.gymName} on Spotter OS` });
  const sent = await sendEmail(null, email, m.subject, m.text, [], false, m.html);
  if (!sent && (process.env.RESEND_API_KEY || process.env.NODE_ENV === "production")) return "We could not email the code. Check the address and try again.";
  if (!sent) console.log(`[dev] sign-up code for ${email}: ${code}`); // local development has no email provider
  return null;
}

/** Creates the gym and its owner login. Null if that email already has one. */
async function createGym(p: { gym_name: string; owner_name: string; member_prefix: string; password_hash: string; email: string }): Promise<string | null> {
  try {
    return await tx(async (c) => {
      let slug = slugify(p.gym_name);
      for (let i = 0; RESERVED.includes(slug) || (await c.query("select 1 from gyms where slug = $1", [slug])).rowCount; i++) {
        slug = `${cleanLabel(slugify(p.gym_name), 34)}-${Math.random().toString(36).slice(2, 6)}`;
        if (i > 8) throw new Error("slug");
      }
      const g = await c.query("insert into gyms (slug, name, member_prefix) values ($1, $2, $3) returning id", [slug, p.gym_name, p.member_prefix]);
      const u = await c.query("insert into users (gym_id, email, name, password_hash, role) values ($1, $2, $3, $4, 'owner') returning id", [g.rows[0].id, p.email, p.owner_name, p.password_hash]);
      return u.rows[0].id as string;
    });
  } catch (e: any) {
    if (e?.code === "23505") return null;
    throw e;
  }
}

export async function verifySignup(_: FormState, f: FormData): Promise<FormState> {
  const email = (await cookies()).get(PENDING_COOKIE)?.value ?? "";
  if (!email) redirect("/gym/signup");
  const code = String(f.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code from the email." };
  if (!(await allow(`otpip:${await ip()}`, 30, 900))) return { error: "Too many attempts. Wait 15 minutes and try again." };
  // one statement checks and claims the row, so two tabs cannot both use the same code
  const row = await one<{ gym_name: string; owner_name: string; member_prefix: string; password_hash: string; email: string }>(
    "delete from signup_otps where email = $1 and code_hash = $2 and expires_at > now() and attempts < 5 returning gym_name, owner_name, member_prefix, password_hash, email",
    [email, codeHash(email, code)],
  );
  if (!row) {
    const left = await one<{ attempts: number; expired: boolean }>("update signup_otps set attempts = attempts + 1 where email = $1 returning attempts, expires_at <= now() as expired", [email]);
    if (!left) return { error: "That code has been used or has expired. Start again to get a new one." };
    if (left.expired) return { error: "That code has expired. Ask for a new one." };
    if (left.attempts >= 5) return { error: "Too many wrong codes. Ask for a new one." };
    return { error: "That code is not right. Check the email and try again." };
  }
  const userId = await createGym(row);
  (await cookies()).delete({ name: PENDING_COOKIE, path: "/gym" });
  if (!userId) redirect("/gym/login");
  await startSession(userId);
  redirect("/gym/app/settings?welcome=1");
}

export type ResendState = { error?: string; sent?: string } | undefined;

export async function resendSignupCode(_: ResendState): Promise<ResendState> {
  void _;
  const email = (await cookies()).get(PENDING_COOKIE)?.value ?? "";
  const row = await one<{ gym_name: string; owner_name: string; member_prefix: string; password_hash: string; wait: number }>(
    "select gym_name, owner_name, member_prefix, password_hash, greatest(0, 60 - extract(epoch from now() - sent_at))::int as wait from signup_otps where email = $1", [email]);
  if (!row) return { error: "This sign-up has expired. Start again." };
  if (row.wait > 0) return { error: `Wait ${row.wait} seconds before asking for another code.` };
  if (!(await allow(`otpsend:${email}`, 5, 3600))) return { error: "Too many codes sent. Try again in an hour." };
  const err = await sendCode(email, { gymName: row.gym_name, name: row.owner_name, prefix: row.member_prefix, hash: row.password_hash });
  return err ? { error: err } : { sent: `A new code is on its way to ${email}.` };
}

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const password = String(f.get("password") ?? "");
  const fail = (error: string): FormState => ({ error, values: { email } });
  if (!EMAIL.test(email) || !password) return fail("Enter your email and password.");
  if (!(await allow(`login:${email}`, 8, 900)) || !(await allow(`loginip:${await ip()}`, 40, 900)))
    return fail("Too many attempts. Wait 15 minutes and try again.");

  const u = await one<{ id: string; name: string; password_hash: string }>("select id, name, password_hash from users where email = $1", [email]);
  // same message for unknown email and wrong password
  if (!u || !(await verifyPassword(password, u.password_hash))) return fail("Email or password is not right.");
  // the password is right: now prove it is really them with a code sent to their email. No session starts until the code is entered.
  if (!(await allow(`otpsend:${email}`, 5, 3600))) return fail("Too many codes sent to this email. Try again in an hour.");
  const err = await sendLoginCode({ id: u.id, email, name: u.name });
  if (err) return fail(err);
  (await cookies()).set(LOGIN_PENDING_COOKIE, signPending(u.id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/gym", maxAge: 600 });
  redirect("/gym/login/verify");
}

/** Emails a fresh 6-digit login code and keeps only its hash. Returns an error message, or null when it went out. */
async function sendLoginCode(u: { id: string; email: string; name: string }): Promise<string | null> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await one(
    `insert into login_otps (user_id, code_hash, expires_at) values ($1,$2, now() + interval '10 minutes')
     on conflict (user_id) do update set code_hash = $2, attempts = 0, expires_at = now() + interval '10 minutes', sent_at = now() returning user_id`,
    [u.id, codeHash(u.email, code)],
  );
  const m = otpEmail({ name: u.name, code, what: "to log in to Spotter OS" });
  const sent = await sendEmail(null, u.email, m.subject, m.text, [], false, m.html);
  if (!sent && (process.env.RESEND_API_KEY || process.env.NODE_ENV === "production")) return "We could not email the code. Try again in a minute.";
  if (!sent) console.log(`[dev] login code for ${u.email}: ${code}`); // local development has no email provider
  return null;
}

export async function verifyLogin(_: FormState, f: FormData): Promise<FormState> {
  const userId = readPending((await cookies()).get(LOGIN_PENDING_COOKIE)?.value);
  if (!userId) redirect("/gym/login");
  const code = String(f.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code from the email." };
  if (!(await allow(`otpip:${await ip()}`, 30, 900))) return { error: "Too many attempts. Wait 15 minutes and try again." };
  const u = await one<{ id: string; email: string; session_v: number }>("select id, email, session_v from users where id = $1", [userId]);
  if (!u) redirect("/gym/login");
  // one statement checks and claims the code, so two tabs cannot both use it
  const row = await one<{ user_id: string }>(
    "delete from login_otps where user_id = $1 and code_hash = $2 and expires_at > now() and attempts < 5 returning user_id",
    [u.id, codeHash(u.email, code)],
  );
  if (!row) {
    const left = await one<{ attempts: number; expired: boolean }>("update login_otps set attempts = attempts + 1 where user_id = $1 returning attempts, expires_at <= now() as expired", [u.id]);
    if (!left) return { error: "That code has been used or has expired. Log in again to get a new one." };
    if (left.expired) return { error: "That code has expired. Ask for a new one." };
    if (left.attempts >= 5) return { error: "Too many wrong codes. Ask for a new one." };
    return { error: "That code is not right. Check the email and try again." };
  }
  (await cookies()).delete({ name: LOGIN_PENDING_COOKIE, path: "/gym" });
  await startSession(u.id, u.session_v);
  redirect("/gym/app");
}

export async function resendLoginCode(_: ResendState): Promise<ResendState> {
  void _;
  const userId = readPending((await cookies()).get(LOGIN_PENDING_COOKIE)?.value);
  if (!userId) return { error: "This log in has expired. Start again." };
  const u = await one<{ id: string; email: string; name: string; wait: number }>(
    "select u.id, u.email, u.name, greatest(0, 60 - extract(epoch from now() - coalesce(o.sent_at, now() - interval '1 hour')))::int as wait from users u left join login_otps o on o.user_id = u.id where u.id = $1", [userId]);
  if (!u) return { error: "This log in has expired. Start again." };
  if (u.wait > 0) return { error: `Wait ${u.wait} seconds before asking for another code.` };
  if (!(await allow(`otpsend:${u.email}`, 5, 3600))) return { error: "Too many codes sent. Try again in an hour." };
  const err = await sendLoginCode(u);
  return err ? { error: err } : { sent: `A new code is on its way to ${u.email}.` };
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/**
 * Where the link in the email points. In production this must be the real address (APP_URL); the Host header is never trusted
 * there, because a forged one could send the reset link to someone else's site.
 */
async function appUrl(): Promise<string | null> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") return null;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export type ResetRequestState = { error?: string; sent?: string } | undefined;

/** Always answers the same way, so nobody can use this form to find out which emails have an account. */
export async function requestReset(_: ResetRequestState, f: FormData): Promise<ResetRequestState> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { error: "Enter the email address you log in with." };
  if (!(await allow(`forgotip:${await ip()}`, 10, 3600)) || !(await allow(`forgot:${email}`, 3, 3600)))
    return { error: "Too many requests. Try again in an hour." };
  const sent = { sent: `If ${email} has an account, we have emailed it a link to set a new password. The link works once and expires in 1 hour.` };

  const base = await appUrl(); // headers can only be read now, inside the request
  // Everything that differs between a known and an unknown email happens after the reply, so response time gives nothing away.
  after(async () => {
    try {
      const u = await one<{ id: string; gym_id: string; name: string }>("select id, gym_id, name from users where email = $1", [email]);
      if (!u) return;
      if (!base) { console.error("[reset] APP_URL is not set, so no reset link was sent"); return; }
      const token = randomBytes(32).toString("base64url");
      await tx(async (c) => {
        await c.query("select 1 from users where id = $1 for update", [u.id]); // two requests at once take turns, so only one link stays live
        await c.query("delete from password_resets where expires_at < now() - interval '1 day'");
        await c.query("delete from password_resets where user_id = $1 and used_at is null", [u.id]); // only the newest link works
        await c.query("insert into password_resets (user_id, token_hash, expires_at) values ($1, $2, now() + interval '1 hour')", [u.id, sha(token)]);
      });
      await sendEmail(u.gym_id, email, "Set a new password", `Hi ${u.name},\n\nOpen this link to set a new password for your Spotter OS login. It works once and expires in 1 hour.\n\n${base}/gym/reset/${token}\n\nIf you did not ask for this, ignore this email. Your password stays as it is.`, [], false);
    } catch (e) {
      console.error("[reset] failed", e);
    }
  });
  return sent;
}

export type ResetState = { error?: string } | undefined;

export async function resetPassword(_: ResetState, f: FormData): Promise<ResetState> {
  const token = String(f.get("token") ?? "");
  const password = String(f.get("password") ?? "");
  const again = String(f.get("again") ?? "");
  if (password.length < 8) return { error: "The password must be at least 8 characters." };
  if (password.length > 200) return { error: "The password can be at most 200 characters." };
  if (password !== again) return { error: "The two passwords are not the same." };
  if (!(await allow(`resetip:${await ip()}`, 20, 3600))) return { error: "Too many tries. Try again in an hour." };
  // check the link before the slow password hashing, so bogus requests stay cheap
  if (!(await one("select 1 from password_resets where token_hash = $1 and used_at is null and expires_at > now()", [sha(token)]))) return { error: "This link has already been used or has expired. Ask for a new one." };
  const hash = await hashPassword(password);
  const done = await tx(async (c) => {
    // the row is locked and marked used in the same step, so the link cannot be used twice even by two clicks at once
    const r = await c.query("update password_resets set used_at = now() where token_hash = $1 and used_at is null and expires_at > now() returning user_id", [sha(token)]);
    if (!r.rowCount) return false;
    const uid = r.rows[0].user_id;
    await c.query("update users set password_hash = $2, session_v = session_v + 1 where id = $1", [uid, hash]); // ends sessions that are open
    await c.query("delete from password_resets where user_id = $1 and used_at is null", [uid]);
    return true;
  });
  if (!done) return { error: "This link has already been used or has expired. Ask for a new one." };
  redirect("/gym/login?reset=1");
}

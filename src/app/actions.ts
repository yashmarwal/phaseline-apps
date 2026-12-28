"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, readSession } from "@/lib/auth";
import { q } from "@/lib/db";

export async function logout() {
  const jar = await cookies();
  const tok = readSession(jar.get(SESSION_COOKIE)?.value);
  // Sessions are signed cookies with no server-side list, so "logged out" has to mean "this version of the login is dead":
  // a stolen copy of the cookie stops working too. The same user's other devices are asked to log in again.
  if (tok) await q("update users set session_v = session_v + 1 where id = $1 and session_v = $2", [tok.userId, tok.version]).catch(() => {});
  jar.delete(SESSION_COOKIE);
  redirect("/gym/login");
}

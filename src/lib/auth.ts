import "server-only";
import { scrypt, randomBytes, timingSafeEqual, createHmac } from "node:crypto";

const SECRET = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET (32+ chars) is required");
  return s;
};

export const SESSION_COOKIE = "pl_session";
export const PENDING_COOKIE = "pl_pending_signup";
export const LOGIN_PENDING_COOKIE = "pl_pending_login";
export const SESSION_DAYS = 30;

const scryptAsync = (pw: string, salt: Buffer) =>
  new Promise<Buffer>((res, rej) => scrypt(pw, salt, 64, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw: string): Promise<string> {
  pw = pw.normalize("NFC"); // the same password typed on different keyboards compares equal
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scryptAsync(pw, salt)).toString("hex")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  pw = pw.normalize("NFC");
  const [s, h] = stored.split(":");
  if (!s || !h) return false;
  const a = await scryptAsync(pw, Buffer.from(s, "hex"));
  const b = Buffer.from(h, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const mac = (body: string) => createHmac("sha256", SECRET()).update(body).digest("base64url");

export function signSession(userId: string, version = 1, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ u: userId, v: version, exp: now + SESSION_DAYS * 86_400_000 })).toString("base64url");
  return `${body}.${mac(body)}`;
}

export function readSession(token: string | undefined, now = Date.now()): { userId: string; version: number } | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const good = mac(body);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    return typeof p.u === "string" && p.exp > now ? { userId: p.u, version: Number(p.v) || 1 } : null;
  } catch {
    return null;
  }
}

/** The "password was right, now enter the emailed code" step. A signed, short-lived note of who is logging in, so it cannot be made up. */
export function signPending(userId: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ u: userId, exp: now + 10 * 60_000, k: "login" })).toString("base64url");
  return `${body}.${mac(body)}`;
}

export function readPending(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const good = mac(body);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    return p.k === "login" && typeof p.u === "string" && p.exp > now ? p.u : null;
  } catch {
    return null;
  }
}

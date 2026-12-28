import "server-only";
import { Pool, types, type PoolClient } from "pg";

// dates stay "YYYY-MM-DD" strings (no timezone shifts), counts and sums come back as numbers
types.setTypeParser(1082, (v) => v);
types.setTypeParser(20, (v) => Number(v));
types.setTypeParser(1700, (v) => Number(v));

const g = globalThis as unknown as { __pool?: Pool };
const pool =
  g.__pool ??
  (g.__pool = (() => {
    const p = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      connectionTimeoutMillis: 5000, // database down or unreachable: fail in 5 s instead of hanging the request
      idleTimeoutMillis: 30000,
      // A client-side limit. A "statement_timeout" setting would be sent when the connection opens, and a PgBouncer-style pooler (Supabase's dedicated pooler) can refuse that.
      // To also stop the query inside Postgres, run once: alter role postgres set statement_timeout = '15s' (the setting then applies to every new connection, pooled or not).
      query_timeout: 15000,
      keepAlive: true,
      ssl: process.env.DATABASE_SSL === "1" ? { rejectUnauthorized: false } : undefined,
    });
    // An idle connection that the server drops (restart, failover) emits 'error'. Without a listener Node exits the whole process.
    p.on("error", (e) => console.error("[db] idle connection lost:", e.message));
    return p;
  })());

// Postgres refuses the NUL character in text, which turned pasted junk into a 500. Drop it before it reaches the database.
const clean = (params: unknown[]) => params.map((p) => (typeof p === "string" && p.includes("\u0000") ? p.replace(/\u0000/g, "") : p));

export async function q<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool.query(sql, clean(params))).rows as T[];
}

export async function one<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(sql, params))[0] ?? null;
}

export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  const marked = c as unknown as { __clean?: boolean; query: (...a: any[]) => any };
  if (!marked.__clean) {
    const raw = marked.query.bind(c);
    marked.query = (sql: any, params?: unknown[], ...rest: any[]) => (Array.isArray(params) ? raw(sql, clean(params), ...rest) : raw(sql, params, ...rest));
    marked.__clean = true;
  }
  let broken = false;
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    // if even the rollback fails the connection is dead: throw it away and keep the real error
    try { await c.query("rollback"); } catch { broken = true; }
    throw e;
  } finally {
    c.release(broken);
  }
}

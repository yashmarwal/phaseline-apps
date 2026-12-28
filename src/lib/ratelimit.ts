import "server-only";
import { one } from "@/lib/db";

/** Returns true if the call is allowed. Fixed window per key, stored in Postgres. */
export async function allow(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const r = await one<{ hits: number }>(
    `insert into rate_limits (key, hits, window_start) values ($1, 1, now())
     on conflict (key) do update set
       hits = case when rate_limits.window_start < now() - make_interval(secs => $2::int) then 1 else rate_limits.hits + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(secs => $2::int) then now() else rate_limits.window_start end
     returning hits`,
    [key, windowSeconds],
  );
  return (r?.hits ?? 1) <= max;
}

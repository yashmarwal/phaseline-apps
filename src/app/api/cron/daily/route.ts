import { timingSafeEqual } from "node:crypto";
import { q } from "@/lib/db";
import { istDate } from "@/lib/fees-logic";
import { hasAccess } from "@/lib/billing-logic";
import { billingOn } from "@/lib/razorpay";
import { resyncAll } from "@/lib/billing";
import { archiveYears, cleanPayments, sendDaily, sendWeekly } from "@/lib/reports";
import { cleanLogs, gymLifecycle, sendTrainingQuestions, type LifeGym } from "@/lib/lifecycle";

export const dynamic = "force-dynamic";
export const maxDuration = 120; // Pro allows up to 800 s. New gyms stop at 40 s, but a gym that has started can take 25 s (AI timeout) + 2 x 15 s (mail timeouts) if a provider hangs: 40 + 55 = 95 s

const DAY_JOB = "cron-day"; // job_runs marker: this gym is finished for this day
const WORKERS = 3; // gyms handled at the same time (the database pool holds 10)
const START_NEW_GYMS_FOR_MS = 40_000; // after this no new gym is started
const HARD_LIMIT_MS = 55_000; // the billing resync only gets the time left before this (it may start later and then gets 2 s)

function authorised(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/**
 * The daily job. Vercel Cron calls it at 21:00 IST, and on the Pro plan every 5 minutes for about 90 minutes (see README, Going live). Everything inside is safe to repeat:
 * a gym that finished today gets a "cron-day" marker and later calls skip it, so each call carries on where the last one stopped. One call
 * works on a few gyms at a time and stops starting new gyms before the platform limit, so a run is not cut off in the middle of a gym.
 * The log clean-up, the weekly training mail and the billing resync run in the call that finishes the last gym.
 * Calls with ?only= or ?date= (tests) ignore the markers and run what they are asked to.
 */
export async function GET(req: Request) {
  if (!authorised(req)) return new Response("Unauthorized", { status: 401 });
  const t0 = Date.now();
  const asked = new URL(req.url).searchParams.get("date"); // for testing a given day; the secret is still required
  const today = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : istDate();
  const only = new URL(req.url).searchParams.get("only"); // for tests: run for one gym only (the secret is still required)
  const resumable = !asked && !only;
  const monday = new Date(`${today}T00:00:00Z`).getUTCDay() === 1;
  const gyms = (await q<LifeGym>("select id, name, created_at, rz_status, rz_current_end, rz_ending, rz_subscription_id, deletion_requested_at from gyms order by created_at")).filter((g) => !only || g.id === only);
  const finished = new Set(resumable ? (await q<{ gym_id: string }>("select gym_id from job_runs where job = $1 and period = $2", [DAY_JOB, today])).map((r) => r.gym_id) : []);
  const queue = gyms.filter((g) => !finished.has(g.id));
  await q("delete from rate_limits where window_start < now() - interval '1 day'"); // old counters are never read again
  const out = { today, gyms: gyms.length, pending: 0, processed: 0, daily: 0, weekly: 0, archived: [] as string[], deleted: 0, erased: [] as string[], lifecycle: {} as Record<string, string[]>, logs: null as unknown, training: 0, failed: [] as string[], billing: { checked: 0, failed: 0 } };

  const handle = async (g: LifeGym) => {
    try {
      const did = await gymLifecycle(g, today);
      if (did.length) out.lifecycle[g.id] = did;
      if (did.includes("erased")) { out.erased.push(g.id); return; }
      if (!g.deletion_requested_at) { // switched off: no summaries, no archiving
        const paying = !billingOn() || hasAccess(g.rz_status, g.rz_current_end, new Date(), g.rz_ending); // no summary emails for a gym that stopped paying
        if (paying && (await sendDaily(g, today))) out.daily++;
        if (paying && monday && (await sendWeekly(g, today))) out.weekly++;
        out.archived.push(...(await archiveYears(g)));
        out.deleted += await cleanPayments(g);
      }
      out.processed++;
      if (resumable) await q("insert into job_runs (gym_id, job, period) values ($1,$2,$3) on conflict do nothing", [g.id, DAY_JOB, today]);
    } catch (e) {
      console.error("[cron] gym failed", g.id, e);
      out.failed.push(g.id); // one gym's failure must not stop the others; the next call tries it again
    }
  };
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, async () => {
    while (next < queue.length && Date.now() - t0 < START_NEW_GYMS_FOR_MS) await handle(queue[next++]);
  }));
  out.pending = queue.length - next + out.failed.length; // not started yet, plus failed (tried again by the next call)

  // the once-a-day steps run in the call that finished the last gym (a later call with nothing left to do leaves them alone)
  if (queue.length - next === 0 && (!resumable || out.processed > 0)) { // a call that only retried a failing gym leaves them alone
    try { out.logs = await cleanLogs(today); } catch (e) { console.error("[cron] log clean-up failed", e); }
    try { if (monday) out.training = await sendTrainingQuestions(); } catch (e) { console.error("[cron] training questions failed", e); }
    try { out.billing = await resyncAll(Math.max(2_000, Math.min(40_000, HARD_LIMIT_MS - (Date.now() - t0)))); } catch (e) { console.error("[cron] billing resync failed", e); }
  }
  return Response.json(out);
}

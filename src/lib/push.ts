import "server-only";
import { setVapidDetails, sendNotification } from "web-push";
import { q } from "@/lib/db";

const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const priv = process.env.VAPID_PRIVATE_KEY;
export const pushEnabled = !!(pub && priv);

/** Sends a short alert to every phone the gym's owners turned alerts on for. Does nothing without VAPID keys. Dead subscriptions are removed. */
export async function pushOwners(gymId: string, payload: { title: string; body: string; url?: string }): Promise<number> {
  if (!pub || !priv) return 0;
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:hello@phaseline.in", pub, priv);
  const subs = await q<{ id: string; endpoint: string; keys: { p256dh: string; auth: string } }>(
    "select s.id, s.endpoint, s.keys from push_subscriptions s join users u on u.id = s.user_id where s.gym_id = $1 and u.role = 'owner'", [gymId]);
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), { TTL: 3600 });
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await q("delete from push_subscriptions where id = $1", [s.id]);
      else console.error("[push] failed", e?.statusCode ?? e);
    }
  }));
  return sent;
}

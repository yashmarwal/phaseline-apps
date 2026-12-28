import { q } from "@/lib/db";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

async function owner() {
  const s = await getSession();
  return s && s.user.role === "owner" && s.gym.billing.access ? s : null;
}

export async function POST(req: Request) {
  const s = await owner();
  if (!s) return new Response(null, { status: 403 });
  const b = await req.json().catch(() => null);
  const ok = b && typeof b.endpoint === "string" && b.endpoint.startsWith("https://") && b.endpoint.length < 1000 && typeof b.keys?.p256dh === "string" && typeof b.keys?.auth === "string";
  if (!ok) return new Response("Bad subscription", { status: 400 });
  // An endpoint belongs to a browser, not to a gym: the same phone can be used by the owner of another gym after a log out, so a repeat
  // registration moves the row to the caller. Taking over needs the endpoint URL, which only the browser and the push service know.
  await q(
    `insert into push_subscriptions (gym_id, user_id, endpoint, keys) values ($1,$2,$3,$4)
     on conflict (endpoint) do update set gym_id = excluded.gym_id, user_id = excluded.user_id, keys = excluded.keys`,
    [s.gym.id, s.user.id, b.endpoint, JSON.stringify({ p256dh: b.keys.p256dh, auth: b.keys.auth })]);
  return new Response(null, { status: 204 });
}

export async function DELETE(req: Request) {
  const s = await owner();
  if (!s) return new Response(null, { status: 403 });
  const b = await req.json().catch(() => null);
  if (b && typeof b.endpoint === "string") await q("delete from push_subscriptions where gym_id = $1 and endpoint = $2", [s.gym.id, b.endpoint]);
  return new Response(null, { status: 204 });
}

import "server-only";

/** Billing is off until all three Razorpay settings exist, so local work and tests need no account. */
export const billingOn = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_PLAN_ID);

export type RzSub = { id: string; status: string; current_end: number | null; paid_count: number; short_url?: string; has_scheduled_changes?: boolean; notes?: Record<string, unknown> };
export type RzPlan = { period: string; interval: number; item: { amount: number; currency: string } };

/** Razorpay REST call. Throws an Error carrying Razorpay's own message. 10 second limit so a slow API never hangs a page. */
export async function rz<T>(method: "GET" | "POST", path: string, body?: unknown, timeoutMs = 10_000): Promise<T> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const r = await fetch(`${process.env.RAZORPAY_API_URL || "https://api.razorpay.com/v1"}${path}`, {
    method,
    headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const text = await r.text();
  let j: any = {};
  try { j = JSON.parse(text); } catch { /* not JSON */ }
  if (!r.ok) throw new Error(`Razorpay ${r.status}: ${j?.error?.description ?? text.slice(0, 200)}`);
  return j as T;
}

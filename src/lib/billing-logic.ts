// Billing rules with no database or network, so they can be unit tested.
import { createHmac, timingSafeEqual } from "node:crypto";

/** After a paid period ends the gym keeps working this long while Razorpay retries or the webhook arrives. */
export const GRACE_DAYS = 5;
const DAY = 86_400_000;

/**
 * Whether the gym may use the app.
 * active / pending (a charge failed and is being retried): until the paid period ends plus the grace days.
 * Anything else (cancelled, halted, expired, never paid): only while a period that was already paid for is still running.
 */
export function hasAccess(status: string, currentEnd: Date | null, now: Date = new Date(), ending = false): boolean {
  const end = currentEnd ? currentEnd.getTime() : null;
  // "ending": cancelled at period end. Razorpay still calls it active, but there will be no renewal, so no grace days.
  if (status === "active" && !ending) return end === null || now.getTime() < end + GRACE_DAYS * DAY;
  if (status === "pending") return end !== null && now.getTime() < end + GRACE_DAYS * DAY;
  return end !== null && now.getTime() < end;
}

/** Can the owner start a new subscription now? Not while one is running or a paid period is left. */
export function canSubscribe(status: string, currentEnd: Date | null, now: Date = new Date(), ending = false): boolean {
  if (["pending", "authenticated", "paused"].includes(status) || (status === "active" && !ending)) return false;
  return !(currentEnd && now.getTime() < currentEnd.getTime());
}

function sigOk(secret: string, data: string, given: string): boolean {
  const want = createHmac("sha256", secret).update(data).digest("hex");
  return given.length === want.length && timingSafeEqual(Buffer.from(given), Buffer.from(want));
}

/** Razorpay Checkout returns payment id, subscription id and a signature of "payment_id|subscription_id". */
export const checkoutSignatureOk = (secret: string, paymentId: string, subscriptionId: string, signature: string) =>
  sigOk(secret, `${paymentId}|${subscriptionId}`, signature);

/** Webhooks are signed over the exact raw request body. */
export const webhookSignatureOk = (secret: string, rawBody: string, signature: string) => sigOk(secret, rawBody, signature);

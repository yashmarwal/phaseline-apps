import "server-only";
import { q } from "@/lib/db";
import type { Session } from "@/lib/session";

export async function audit(s: Session, action: string, details?: Record<string, unknown>): Promise<void> {
  try {
    await q("insert into audit_log (gym_id, user_id, action, details) values ($1, $2, $3, $4)", [s.gym.id, s.user.id, action, details ? JSON.stringify(details) : null]);
  } catch (e) {
    console.error("[audit] failed", e); // an audit failure must never fail the action itself
  }
}

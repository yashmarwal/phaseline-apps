import "server-only";
import { one } from "@/lib/db";
import { istDate } from "@/lib/fees-logic";

/** Two small counts for the bottom dock: new free-trial requests, and whether anyone's fee is overdue. */
export async function dockBadges(gymId: string): Promise<{ trials: number; overdue: boolean }> {
  const r = await one<{ trials: string; overdue: boolean }>(
    `select (select count(*) from trials where gym_id = $1 and status = 'new') trials,
            exists (select 1 from members where gym_id = $1 and status = 'active' and due_date < $2) overdue`, [gymId, istDate()]);
  return { trials: Number(r?.trials ?? 0), overdue: !!r?.overdue };
}

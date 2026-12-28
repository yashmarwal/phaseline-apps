import { q } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { getSession } from "@/lib/session";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSession();
  if (!s || s.user.role !== "owner" || s.gym.deletion) return new Response("Not allowed", { status: 403 });
  const rows = await q<any>(
    `select number, name, phone, email, to_char(dob,'YYYY-MM-DD') dob, address, status, plan, last_amount, to_char(due_date,'YYYY-MM-DD') due, to_char(joined_at,'YYYY-MM-DD') joined, notes
     from members where gym_id = $1 order by number`, [s.gym.id]);
  await audit(s, "export.members", { rows: rows.length });
  const csv = toCsv(["Member number", "Name", "Phone", "Email", "Date of birth", "Address", "Status", "Plan", "Last amount (INR)", "Next due", "Joined", "Staff notes"],
    rows.map((r) => [r.number, r.name, r.phone, r.email, r.dob, r.address, r.status, r.plan, r.last_amount, r.due, r.joined, r.notes]));
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="members-${s.gym.slug}.csv"`, "cache-control": "no-store" } });
}

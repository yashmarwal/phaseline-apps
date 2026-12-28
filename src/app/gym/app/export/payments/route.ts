import { toCsv } from "@/lib/csv";
import { getSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { isRealDate, istDate } from "@/lib/fees-logic";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";
const D = { test: isRealDate };

export async function GET(req: Request) {
  const s = await getSession();
  if (!s || s.user.role !== "owner" || s.gym.deletion) return new Response("Not allowed", { status: 403 });
  const u = new URL(req.url).searchParams;
  const to = D.test(u.get("to") ?? "") ? u.get("to")! : istDate();
  const from = D.test(u.get("from") ?? "") ? u.get("from")! : "2000-01-01";
  const rows = await q<any>(
    `select to_char(p.paid_at at time zone 'Asia/Kolkata','YYYY-MM-DD') paid, m.number, m.name, m.phone, p.amount, p.method, p.months
     from payments p join members m on m.id = p.member_id
     where p.gym_id = $1 and (p.paid_at at time zone 'Asia/Kolkata')::date between $2 and $3 order by p.paid_at`, [s.gym.id, from, to]);
  await audit(s, "export.payments", { from, to, rows: rows.length });
  const csv = toCsv(["Date", "Member number", "Name", "Phone", "Amount (INR)", "Method", "Months paid for"], rows.map((r) => [r.paid, r.number, r.name, r.phone, r.amount, r.method, r.months]));
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="payments-${from}-to-${to}.csv"`, "cache-control": "no-store" } });
}

import { getSession } from "@/lib/session";
import { listMembers } from "@/lib/members";

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return new Response(null, { status: 401 });
  if (s.gym.deletion) return new Response(null, { status: 403 }); // switched off while waiting to be deleted (a lapsed subscription only makes the app view-only)
  const term = new URL(req.url).searchParams.get("q") ?? "";
  if (term.trim().length < 2) return Response.json([]);
  const { rows } = await listMembers(s.gym.id, { q: term, filter: "all" }, 8);
  return Response.json(rows.map((m) => ({ id: m.id, name: m.name, number: m.number, phone: m.phone })));
}

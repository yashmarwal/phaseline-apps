import { getSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import { dataFiles } from "@/lib/lifecycle";

export const dynamic = "force-dynamic";

/** "Download your data": one CSV per name (members, payments, expenses, free-trials). Open to the owner even when the subscription has lapsed. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const s = await getSession();
  if (!s || s.user.role !== "owner" || s.gym.deletion) return new Response("Not allowed", { status: 403 });
  const { name } = await params;
  const file = (await dataFiles(s.gym.id, s.gym.slug)).find((f) => f.filename.startsWith(`${name}-`));
  if (!file) return new Response("Not found", { status: 404 });
  await audit(s, `export.${name}`, {});
  return new Response(file.content, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${file.filename}"`, "cache-control": "no-store" } });
}

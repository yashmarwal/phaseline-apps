import { getMember } from "@/lib/members";
import { getSession } from "@/lib/session";
import { istDate } from "@/lib/fees-logic";
import { feeMessage, waLink } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/** Opens WhatsApp with this member's fee reminder already typed. The text is built here, not in every list row. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s) return new Response(null, { status: 401 });
  if (s.gym.deletion) return new Response(null, { status: 403 }); // switched off while waiting to be deleted (a lapsed subscription only makes the app view-only)
  const m = await getMember(s.gym.id, (await params).id);
  if (!m) return new Response(null, { status: 404 });
  return Response.redirect(waLink(m.phone, feeMessage(m, s.gym.name, istDate())), 302); // no reminder due: plain chat
}

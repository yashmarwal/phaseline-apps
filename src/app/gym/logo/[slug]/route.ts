import { one } from "@/lib/db";
import { imageResponse } from "@/lib/image";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await one<{ logo: Buffer; logo_type: string }>("select logo, logo_type from gyms where slug = $1 and logo is not null", [slug]);
  return g ? imageResponse(g.logo, g.logo_type, false) : new Response(null, { status: 404 });
}

import { one } from "@/lib/db";
import { imageResponse } from "@/lib/image";
import { getSession } from "@/lib/session";

// Photos are private: only a signed-in user of the same gym can load one.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  const { id } = await params;
  if (!s || !/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  if (s.gym.deletion) return new Response(null, { status: 403 }); // switched off while waiting to be deleted (a lapsed subscription only makes the app view-only)
  const small = new URL(req.url).searchParams.get("s") === "t";
  const m = await one<{ photo: Buffer; photo_type: string; thumb: Buffer | null }>(`select ${small ? "coalesce(thumb, photo) photo, case when thumb is null then photo_type when substring(thumb from 1 for 2) = '\\xffd8'::bytea then 'image/jpeg' else 'image/webp' end photo_type, thumb" : "photo, photo_type, null::bytea thumb"} from members where gym_id = $1 and id = $2`, [s.gym.id, id]);
  return m ? imageResponse(m.photo, m.photo_type, true) : new Response(null, { status: 404 });
}

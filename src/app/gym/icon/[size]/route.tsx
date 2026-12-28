import { ImageResponse } from "next/og";
import { getSession } from "@/lib/session";
import { PRESETS, inkOn, isHex, DEFAULT_THEME } from "@/lib/theme";
import { initials } from "@/lib/format";

export const dynamic = "force-dynamic";
const SIZES = new Set([180, 192, 512]);

/** Home screen icon: the gym's initials on its accent colour. `?maskable=1` leaves a safe margin for round icon masks. */
export async function GET(req: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const s = await getSession();
  const preset = PRESETS.find((p) => p.id === (s?.gym.theme ?? DEFAULT_THEME)) ?? PRESETS[0];
  const bg = s && isHex(s.gym.accent) ? s.gym.accent : preset.accent;
  const maskable = new URL(req.url).searchParams.has("maskable");
  const text = initials(s?.gym.name ?? "Gym") || "G";
  const font = Math.round(size * (maskable ? 0.3 : 0.42));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: bg, color: inkOn(bg), fontSize: font, fontWeight: 800, letterSpacing: -font * 0.04 }}>{text}</div>
    ),
    { width: size, height: size, headers: { "cache-control": "private, max-age=3600" } },
  );
}

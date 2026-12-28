import { getSession } from "@/lib/session";
import { PRESETS, themeColor } from "@/lib/theme";

export const dynamic = "force-dynamic";

/** One manifest per gym, so the home screen icon and name are the gym's own. */
export async function GET() {
  const s = await getSession();
  const name = s?.gym.name ?? "Spotter OS";
  const color = s ? themeColor(s.gym.theme, s.gym.accent) : PRESETS[0].accent;
  const icons = [192, 512].flatMap((n) => [
    { src: `/gym/icon/${n}`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" },
    { src: `/gym/icon/${n}?maskable=1`, sizes: `${n}x${n}`, type: "image/png", purpose: "maskable" },
  ]);
  return Response.json(
    { name: `${name}`, short_name: name.length > 12 ? name.slice(0, 12).trim() : name, description: "Run your gym: members, fees and alerts.", id: "/gym/app", start_url: "/gym/app", scope: "/", display: "standalone", orientation: "any", background_color: "#ffffff", theme_color: color, icons },
    { headers: { "content-type": "application/manifest+json", "cache-control": "private, max-age=0, must-revalidate" } },
  );
}

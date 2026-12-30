import { getSession } from "@/lib/session";
import { PRESETS, themeColor } from "@/lib/theme";

export const dynamic = "force-dynamic";

/** The home screen name is the gym's when the browser sends the login cookie, and Spotter OS otherwise. The icon is always the Spotter OS mark. */
export async function GET() {
  const s = await getSession();
  const name = s?.gym.name ?? "Spotter OS";
  const color = s ? themeColor(s.gym.theme, s.gym.accent) : PRESETS[0].accent;
  const icons = [192, 512].flatMap((n) => [
    { src: `/gym/icon/${n}`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" },
    { src: `/gym/icon/${n}?maskable=1`, sizes: `${n}x${n}`, type: "image/png", purpose: "maskable" },
  ]);
  return Response.json(
    { name: `${name}`, short_name: name.length > 12 ? name.slice(0, 12).trim() : name, description: "Run your gym: members, fees and alerts.", id: "/gym/app", start_url: "/gym/app", scope: "/", display: "standalone", orientation: "any", background_color: "#1F2A3A", theme_color: color, icons },
    { headers: { "content-type": "application/manifest+json", "cache-control": "private, max-age=0, must-revalidate" } },
  );
}

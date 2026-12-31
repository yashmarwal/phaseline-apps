import { getSession } from "@/lib/session";
import { themeColor } from "@/lib/theme";

export const dynamic = "force-dynamic";

/**
 * The app can only be installed by a gym that may use it: logged in and (when billing is on) paid. Without a manifest the browser offers no install,
 * and nobody ends up with a home screen app that cannot pay. The home screen name is the gym's, the icon is always the Spotter OS mark.
 */
export async function GET() {
  const s = await getSession();
  if (!s || !s.gym.billing.access) return new Response("Not installable yet", { status: 404, headers: { "cache-control": "private, no-store" } });
  const name = s.gym.name;
  const color = themeColor(s.gym.theme, s.gym.accent);
  const icons = [192, 512].flatMap((n) => [
    { src: `/gym/icon/${n}`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" },
    { src: `/gym/icon/${n}?maskable=1`, sizes: `${n}x${n}`, type: "image/png", purpose: "maskable" },
  ]);
  return Response.json(
    { name: `${name}`, short_name: name.length > 12 ? name.slice(0, 12).trim() : name, description: "Run your gym: members, fees and alerts.", id: "/gym/app", start_url: "/gym/app", scope: "/", display: "standalone", orientation: "any", background_color: "#1F2A3A", theme_color: color, icons },
    { headers: { "content-type": "application/manifest+json", "cache-control": "private, max-age=0, must-revalidate" } },
  );
}

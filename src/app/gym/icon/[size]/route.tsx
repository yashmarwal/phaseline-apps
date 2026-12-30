import { ImageResponse } from "next/og";
import { INK, SpotterMark } from "@/lib/brand-art";

const SIZES = new Set([180, 192, 512]);

/** Home screen icon: the Spotter OS mark on ink. It is the same for every gym, because browsers fetch icons without the login cookie. ?maskable=1 leaves a safe margin for round icon masks. */
export async function GET(req: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const maskable = new URL(req.url).searchParams.has("maskable");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: INK }}>
        <SpotterMark width={Math.round(size * (maskable ? 0.5 : 0.64))} />
      </div>
    ),
    { width: size, height: size, headers: { "cache-control": "public, max-age=86400, stale-while-revalidate=604800" } },
  );
}

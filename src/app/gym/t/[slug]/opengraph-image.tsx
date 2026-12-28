import { ImageResponse } from "next/og";
import { one } from "@/lib/db";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Book a free trial";

/** The preview a gym's free-trial link shows when it is shared: the gym's name, not a generic picture. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const g = await one<{ name: string; address: string | null }>("select name, address from gyms where slug = $1 and deletion_requested_at is null", [(await params).slug]).catch(() => null);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#14213D", color: "#fff" }}>
        <div style={{ fontSize: 40, color: "#5FC1B5", fontWeight: 700 }}>Book a free trial</div>
        <div style={{ fontSize: 88, fontWeight: 700, lineHeight: 1.1, marginTop: 24 }}>{g?.name ?? "Free trial"}</div>
        {g?.address ? <div style={{ fontSize: 34, color: "#C9D2E3", marginTop: 32 }}>{g.address.slice(0, 90)}</div> : null}
      </div>
    ),
    size,
  );
}

import { ImageResponse } from "next/og";
import { CREAM, GOLD, INK, SpotterMark } from "@/lib/brand-art";

export const alt = "Spotter OS: run your gym from your phone";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture shown when a link to this site is shared (WhatsApp, Instagram, iMessage). Pages with their own opengraph-image replace it. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: INK, color: CREAM }}>
        <SpotterMark width={150} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.08 }}>Members, fees and alerts for your gym, in one app</div>
          <div style={{ fontSize: 34, color: GOLD, marginTop: 30 }}>Spotter OS, made by Phaseline Technologies</div>
        </div>
      </div>
    ),
    size,
  );
}

import { ImageResponse } from "next/og";

export const alt = "Phaseline Apps: management apps for gyms and schools";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture shown when a link to this site is shared (WhatsApp, Instagram, iMessage). Pages with their own opengraph-image replace it. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#14213D", color: "#fff" }}>
        <div style={{ fontSize: 36, color: "#5FC1B5", fontWeight: 700 }}>Phaseline</div>
        <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.1, marginTop: 24 }}>Apps for the people who run the place</div>
        <div style={{ fontSize: 34, color: "#C9D2E3", marginTop: 32 }}>Spotter OS for gyms. Campus Core for schools, coming soon.</div>
      </div>
    ),
    size,
  );
}

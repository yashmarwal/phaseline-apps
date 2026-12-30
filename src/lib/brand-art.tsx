import { SPOTTER_MONO } from "@/components/landing/Mark";

export const INK = "#1F2A3A";
export const GOLD = "#D4B67A";
export const CREAM = "#FAF6EC";

/** The Spotter OS mark as an inline svg that next/og can draw. width is the mark's width; its height follows the artwork. */
export function SpotterMark({ width, color = CREAM }: { width: number; color?: string }) {
  const [, , w, h] = SPOTTER_MONO.viewBox.split(" ").map(Number);
  return (
    <svg width={width} height={Math.round((width * h) / w)} viewBox={SPOTTER_MONO.viewBox} fill={color} fillRule="evenodd">
      <path d={SPOTTER_MONO.d} />
    </svg>
  );
}

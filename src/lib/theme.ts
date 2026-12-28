// Gym themes: a preset (accent plus a neutral family) and an optional custom accent.
// Output is plain CSS custom properties, so switching a theme costs no JavaScript.
// Text colours are computed from the accent so every choice stays readable.

type Neutrals = { canvas: string; card: string; ink: string; mute: string; line: string };
type Family = { light: Neutrals };

const FAMILIES: Record<string, Family> = {
  neutral: {
    light: { canvas: "#f4f5f6", card: "#ffffff", ink: "#14171a", mute: "#5a636d", line: "#e1e4e8" },
  },
  warm: {
    light: { canvas: "#f7f4ef", card: "#ffffff", ink: "#1c1814", mute: "#6a6157", line: "#e8e2d8" },
  },
  cool: {
    light: { canvas: "#f1f5f9", card: "#ffffff", ink: "#0f1722", mute: "#546273", line: "#dde5ee" },
  },
  green: {
    light: { canvas: "#f2f6f3", card: "#ffffff", ink: "#101a14", mute: "#55665b", line: "#dde7e0" },
  },
};

export type Preset = { id: string; name: string; accent: string; family: keyof typeof FAMILIES };

export const PRESETS: Preset[] = [
  { id: "ember", name: "Ember", accent: "#f26a1b", family: "warm" },
  { id: "ocean", name: "Ocean", accent: "#1f6feb", family: "cool" },
  { id: "forest", name: "Forest", accent: "#1f9d55", family: "green" },
  { id: "crimson", name: "Crimson", accent: "#d62839", family: "neutral" },
  { id: "gold", name: "Gold", accent: "#d9a100", family: "warm" },
  { id: "violet", name: "Violet", accent: "#7c4dff", family: "cool" },
  { id: "teal", name: "Teal", accent: "#0f9aa8", family: "cool" },
  { id: "graphite", name: "Graphite", accent: "#4b5563", family: "neutral" },
];

export const DEFAULT_THEME = "ember";
export const isHex = (s: unknown): s is string => typeof s === "string" && /^#[0-9a-fA-F]{6}$/.test(s);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");

export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better on top of the colour. */
export const inkOn = (bg: string): string => (contrast(bg, "#ffffff") >= contrast(bg, "#111111") ? "#ffffff" : "#111111");

/** Nudge a colour toward white or black until it reaches `min` contrast on `bg` (for accent used as text). */
export function readableOn(color: string, bg: string, min = 4.5): string {
  const target = luminance(bg) < 0.5 ? [255, 255, 255] : [0, 0, 0];
  let c = color;
  for (let i = 0; i < 20 && contrast(c, bg) < min; i++) {
    const [r, g, b] = rgb(c);
    c = toHex([r + (target[0] - r) * 0.12, g + (target[1] - g) * 0.12, b + (target[2] - b) * 0.12]);
  }
  return c;
}

const STATUS = {
  light: { bad: "#b42318", good: "#067647", warn: "#b54708" },
};

function vars(n: Neutrals, picked: string): string {
  const s = STATUS.light;
  // the accent also draws buttons, rings and active tabs, so it must stand out from the card (3:1) 
  const accent = readableOn(picked, n.card, 3);
  return (
    `--c-canvas:${n.canvas};--c-card:${n.card};--c-ink:${n.ink};--c-mute:${n.mute};--c-line:${n.line};` +
    `--c-accent:${accent};--c-accent-ink:${inkOn(accent)};--c-accent-text:${readableOn(readableOn(accent, n.card), n.canvas)};` +
    `--c-bad:${s.bad};--c-good:${s.good};--c-warn:${s.warn};`
  );
}

/** CSS for a gym's theme. Light only. */
export function themeCss(themeId: string | null | undefined, customAccent?: string | null): string {
  const preset = PRESETS.find((p) => p.id === themeId) ?? PRESETS[0];
  const accent = isHex(customAccent) ? customAccent : preset.accent;
  const fam = FAMILIES[preset.family];
  return `:root{${vars(fam.light, accent)}color-scheme:light}`;
}

export function themeColor(themeId: string | null | undefined, customAccent?: string | null): string {
  const preset = PRESETS.find((p) => p.id === themeId) ?? PRESETS[0];
  return isHex(customAccent) ? customAccent : preset.accent;
}

// Soundtrack for the film: a short original music bed (made in code) plus sound effects from SFX Kit (CC0, github.com/wyzowl/sfx-kit).
// Event times are film seconds and follow the scenes: if a scene moves, move its sounds here.
// node audio.mjs <path to a clone of sfx-kit> out/soundtrack.wav
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const KIT = process.argv[2], OUT = process.argv[3] ?? "out/soundtrack.wav";
const SR = 48000, DUR = 62, N = SR * DUR;
const L = new Float32Array(N), R = new Float32Array(N);
const sounds = JSON.parse(readFileSync(join(KIT, "sounds.json"), "utf8"));
const list = Array.isArray(sounds) ? sounds : sounds.sounds ?? Object.values(sounds);
const meta = (id) => { const s = list.find((x) => x.id === id); if (!s) throw new Error("no sound " + id); return s; };

function readWav(path) {
  const b = readFileSync(path); let p = 12, fmt, data;
  while (p < b.length - 8) { const id = b.toString("ascii", p, p + 4), sz = b.readUInt32LE(p + 4); if (id === "fmt ") fmt = { tag: b.readUInt16LE(p + 8), ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }; if (id === "data") { data = b.subarray(p + 8, p + 8 + sz); break; } p += 8 + sz + (sz & 1); }
  const bps = fmt.bits / 8, frames = Math.floor(data.length / (bps * fmt.ch)), ch = [new Float32Array(frames), new Float32Array(frames)];
  for (let i = 0; i < frames; i++) for (let c = 0; c < 2; c++) { const o = (i * fmt.ch + Math.min(c, fmt.ch - 1)) * bps; ch[c][i] = fmt.tag === 3 ? data.readFloatLE(o) : bps === 3 ? data.readIntLE(o, 3) / 8388608 : bps === 2 ? data.readInt16LE(o) / 32768 : data.readInt32LE(o) / 2147483648; }
  if (fmt.sr !== SR) throw new Error(path + " is " + fmt.sr + " Hz");
  return ch;
}
const db = (x) => Math.pow(10, x / 20);
// sfx: place so the sound's sync point meets film time t
const sfx = (id, t, gainDb = -8) => { const m = meta(id), w = readWav(join(KIT, m.file ?? `sounds/${m.category}/${id}.wav`)), s0 = Math.round((t - (m.sync?.at ?? 0)) * SR), g = db(gainDb);
  for (let i = 0; i < w[0].length; i++) { const k = s0 + i; if (k >= 0 && k < N) { L[k] += w[0][i] * g; R[k] += w[1][i] * g; } } };

// ---- music bed: D major, 90 bpm; soft pad, a quiet pluck pattern and a low root note; fades in, lifts for the end card, fades out
const BEAT = 60 / 90, BAR = BEAT * 4, CH = BAR * 2;
const chords = [[50, 54, 57, 61], [47, 50, 54, 57], [43, 47, 50, 54], [45, 49, 52, 56]]; // Dmaj7, Bm7, Gmaj7, A7sus-ish
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
let lpL = 0, lpR = 0;
for (let n = 0; n < N; n++) {
  const t = n / SR, ci = Math.floor(t / CH), ch = chords[ci % 4], x = t - ci * CH;
  const swell = Math.min(1, x / 1.6) * Math.min(1, (CH - x) / 1.2 + 0.25);
  let pl = 0, pr = 0;
  for (const m of ch) { const f = hz(m + 12); pl += Math.sin(2 * Math.PI * f * 0.9965 * t) + 0.3 * Math.sin(4 * Math.PI * f * t); pr += Math.sin(2 * Math.PI * f * 1.0035 * t) + 0.3 * Math.sin(4 * Math.PI * f * t); }
  lpL += (pl - lpL) * 0.05; lpR += (pr - lpR) * 0.05;
  const bass = Math.sin(2 * Math.PI * hz(ch[0] - 12) * t) * Math.min(1, x / 0.1) * Math.exp(-x / 3.2) * 0.5;
  // pluck: eighth notes through the chord tones
  const e = Math.floor(x / (BEAT / 2)), ex = x - e * (BEAT / 2), pn = ch[[0, 2, 1, 3, 2, 1, 3, 2][e % 8]] + 24, pe = Math.min(1, ex / 0.004) * Math.exp(-ex / 0.22);
  const pluck = (Math.sin(2 * Math.PI * hz(pn) * t) + 0.4 * Math.sin(4 * Math.PI * hz(pn) * t)) * pe * 0.35;
  const lvl = Math.min(1, t / 2.5) * (t > 60.2 ? Math.max(0, (62 - t) / 1.8) : 1) * (t >= 56 && t < 60.2 ? 1.25 : 1);
  const pluckOn = t > 4.4 ? 1 : 0.0;   // the hook is pad and low note only; the plucks come in with the product
  L[n] += (lpL * 0.075 * swell + bass * 0.09 + pluck * pluckOn * 0.045) * lvl;
  R[n] += (lpR * 0.075 * swell + bass * 0.09 + pluck * pluckOn * 0.045 * 0.9) * lvl;
}

// ---- effects
const pops = (t0, k, gap = 0.08, id = "pop-small-in", g = -12) => { for (let i = 0; i < k; i++) sfx(id, t0 + i * gap, g); };
// 1 hook
for (let k = 1; k <= 7; k++) sfx("click-tap-soft", 2.0 + 1.7 * k / 7, -14);
pops(1.1, 5, 0.06, "pop-small-in", -16);
sfx("whoosh-fast-soft", 4.45, -12); sfx("sting-tech-short", 5.0, -8); sfx("whoosh-slow-soft", 8.675, -10);
// 2 today
sfx("whoosh-medium-soft", 9.55, -10); pops(9.9 + 0.3, 7, 0.07); sfx("data-countup-medium", 10.3, -12); sfx("data-number-land", 11.7, -12);
sfx("shimmer-short-soft", 12.2, -12); sfx("shimmer-short-soft", 14.2, -12); pops(14.6 + 0.2, 3, 0.1); sfx("shimmer-short-soft", 16.6, -12); sfx("whoosh-fast-soft", 18.55, -12);
// 3 chase
sfx("whoosh-medium-soft", 19.55, -10); pops(19.9, 3, 0.12); sfx("click-mouse-medium", 21.8, -8); sfx("notification-message-in-soft", 22.1, -10);
sfx("whoosh-fast-soft", 25.35, -14); sfx("click-mouse-medium", 26.3, -8); sfx("pop-medium-in", 26.6, -12); sfx("tone-ding-mid", 27.5, -14);
sfx("click-mouse-medium", 28.5, -8); sfx("notification-success-soft", 28.95, -10); sfx("pop-small-out", 29.1, -12); sfx("data-number-land", 29.5, -14);
// 4 cycle
sfx("whoosh-medium-soft", 31.55, -10); sfx("whoosh-slow-soft", 32.7, -14); sfx("pop-small-in", 33.1, -12); sfx("pop-small-in", 34.0, -12);
sfx("click-hover-soft", 34.9, -14); sfx("pop-medium-in", 36.2, -12); sfx("shimmer-short-soft", 36.6, -12); sfx("pop-small-in", 37.0, -12); sfx("whoosh-fast-soft", 38.55, -12);
// 5 members and money
sfx("whoosh-medium-soft", 39.55, -10); pops(40.2, 5, 0.08); sfx("shimmer-short-soft", 40.7, -12);
[42.2, 42.37, 42.53].forEach((t) => sfx("keyboard-letter-medium", t, -10)); sfx("whoosh-fast-soft", 43.7, -14);
sfx("whoosh-medium-soft", 44.95, -10); pops(45.3, 2, 0.08, "pop-medium-in", -13); sfx("data-countup-medium", 45.4, -12); sfx("data-number-land", 46.7, -12); sfx("data-chart-reveal", 45.7, -10); sfx("whoosh-fast-soft", 48.55, -12);
// 6 spotter ai
sfx("whoosh-medium-soft", 49.55, -10); pops(50.2, 3, 0.12); [51.4, 51.5, 51.65, 51.8, 51.9, 52.05, 52.2, 52.3, 52.45, 52.6, 52.7].forEach((t) => sfx("keyboard-letter-medium", t, -11));
sfx("click-button-medium", 53.3, -9); sfx("notification-message-out-soft", 53.9, -10); sfx("whoosh-fast-soft", 55.55, -12);
// 7 end card
sfx("whoosh-slow-soft", 56.3, -10); sfx("sting-tech-long", 57.0, -7); sfx("pop-medium-in", 57.5, -13); sfx("shimmer-short-soft", 58.5, -14);

// soft limit, then write 16-bit stereo; loudness is set when muxing
let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const k = 0.89 / Math.max(peak, 0.89);
const out = Buffer.alloc(44 + N * 4);
out.write("RIFF", 0); out.writeUInt32LE(36 + N * 4, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { out.writeInt16LE(Math.round(Math.tanh(L[i] * k) * 32000), 44 + i * 4); out.writeInt16LE(Math.round(Math.tanh(R[i] * k) * 32000), 46 + i * 4); }
writeFileSync(OUT, out); console.log("wrote", OUT, "peak", peak.toFixed(2));

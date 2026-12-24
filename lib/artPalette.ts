/** Interface colours taken from one piece of artwork. Keys are the theme's CSS variables. */
export type ArtPalette = { bg: string; surface: string; border: string; text: string; muted: string; accent: string; accent2: string };

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function oklch(r: number, g: number, b: number): [number, number, number] {
  const [R, G, B] = [r, g, b].map((v) => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, bb), Math.atan2(bb, a)];
}

/** OKLCH to hex. Chroma is reduced until the colour fits sRGB, so lightness (and with it contrast) is kept. */
function hex(L: number, C: number, h: number): string {
  for (let c = C; ; c -= 0.005) {
    const a = Math.max(c, 0) * Math.cos(h), b = Math.max(c, 0) * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (c <= 0 || rgb.every((v) => v >= -0.0005 && v <= 1.0005)) {
      return `#${rgb.map((v) => Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, "0")).join("")}`;
    }
  }
}

const BINS = 24;
/** Strongest hue among the pixels, weighted by chroma. Null when the picture has almost no colour there. */
function mainHue(px: [number, number, number][], total: number): { h: number; c: number } | null {
  const bins = Array.from({ length: BINS }, () => ({ w: 0, x: 0, y: 0, c: 0 }));
  for (const [, c, h] of px) {
    if (c < 0.03) continue;
    const b = bins[Math.floor(((h + Math.PI) / (2 * Math.PI)) * BINS) % BINS];
    b.w += c; b.c += c * c; b.x += c * Math.cos(h); b.y += c * Math.sin(h);
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
  return best.w / total < 0.002 ? null : { h: Math.atan2(best.y, best.x), c: best.c / best.w };
}

/** RGBA pixels to a dark palette. Lightness steps are fixed, so every palette meets WCAG AA whatever the artwork. */
export function paletteFrom(rgba: ArrayLike<number>): ArtPalette | null {
  const px: [number, number, number][] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4) if (rgba[i + 3] > 200) px.push(oklch(rgba[i], rgba[i + 1], rgba[i + 2]));
  if (!px.length) return null;
  const vivid = mainHue(px.filter(([L]) => L > 0.35), px.length) ?? mainHue(px, px.length);
  const dark = mainHue(px.filter(([L]) => L <= 0.45), px.length) ?? vivid;
  const hd = dark?.h ?? 1, hv = vivid?.h ?? 1;
  const cd = dark ? Math.min(0.055, Math.max(0.02, dark.c * 0.6)) : 0.004;
  const cv = vivid ? Math.min(0.15, Math.max(0.05, vivid.c)) : 0.008;
  return {
    bg: hex(0.19, cd, hd),
    surface: hex(0.27, cd, hd),
    border: hex(0.4, cd, hd),
    text: hex(0.95, Math.min(cv, 0.03), hv),
    muted: hex(0.79, Math.min(cv, 0.035), hv),
    accent: hex(0.79, cv, hv),
    accent2: hex(0.87, cv * 0.7, hv),
  };
}

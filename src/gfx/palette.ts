// SNES BGR555: 5 bits per channel, so every channel is a multiple of 8 (0..248).
// Material ramps run outline → dark → base → light → hot with the light source at the top-left.
// The outline is a dark shade of the ramp's own hue, never pure black.
// These values are a starting kit: the art ticket replaces them per docs/art-direction.md.

function q(v: number): number {
  const c = Math.round(v / 8) * 8;
  return c < 0 ? 0 : c > 248 ? 248 : c;
}

/** One channel quantized to BGR555 (a multiple of 8 in 0..248), for code that works in numbers. */
export const snesChannel = q;

function hex2(v: number): string {
  return v.toString(16).padStart(2, '0');
}

/** Quantizes to 15-bit color: `snes('#2244a3')` or `snes(34, 68, 163)` → `'#2040a0'`. */
export function snes(hexOrR: string | number, g?: number, b?: number): string {
  let r: number;
  if (typeof hexOrR === 'string') {
    const m = /^#?([0-9a-f]{6})$/i.exec(hexOrR.trim());
    if (!m) throw new Error(`snes(): bad color "${hexOrR}"`);
    const n = parseInt(m[1] as string, 16);
    r = (n >> 16) & 255;
    g = (n >> 8) & 255;
    b = n & 255;
  } else {
    r = hexOrR;
  }
  return `#${hex2(q(r))}${hex2(q(g ?? 0))}${hex2(q(b ?? 0))}`;
}

/** True if `hex` is `#rrggbb` with every channel a multiple of 8. */
export function isSnesColor(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1] as string, 16);
  return ((n >> 16) & 7) === 0 && ((n >> 8) & 7) === 0 && (n & 7) === 0;
}

/** Linear blend of two colors, re-quantized. For building in-between ramp steps and gradients. */
export function mix(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (s: number) => ((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * t;
  return snes(ch(16), ch(8), ch(0));
}

type Ramp = Readonly<Record<string, string>>;

function ramp<T extends Record<string, string>>(r: T): Readonly<T> {
  const out: Record<string, string> = {};
  for (const k in r) out[k] = snes(r[k] as string);
  return Object.freeze(out) as Readonly<T>;
}

/** Default sprite outline: a near-black violet, never pure black. */
export const OUTLINE = snes('#100818');
export const WHITE = snes('#f8f8f8');
export const BLACK = snes('#000000');
export const TRANSPARENT = 'transparent';

/** Key layout shared by every material ramp, so one sprite grid can be re-skinned by swapping ramps. */
export type ColorRamp = Readonly<{
  outline: string;
  dark: string;
  base: string;
  light: string;
  hot: string;
}>;

function ramp5(outline: string, dark: string, base: string, light: string, hot: string): ColorRamp {
  return ramp({ outline, dark, base, light, hot });
}

// Six hues around the wheel.
export const PINK = ramp5('#58083c', '#b01070', '#ff2a9d', '#ff80c8', '#ffd0ec');
export const ORANGE = ramp5('#581808', '#b84008', '#ff6c11', '#ffa858', '#ffe0b0');
export const YELLOW = ramp5('#583800', '#b88800', '#f9c80e', '#ffe870', '#fff8c8');
export const MINT = ramp5('#064830', '#10a068', '#3dffb0', '#98ffd8', '#e0fff0');
export const CYAN = ramp5('#063c58', '#1090b0', '#2de2e6', '#90f4f8', '#e0ffff');
export const VIOLET = ramp5('#281060', '#6028b8', '#9d4dff', '#c498ff', '#ecdcff');

// Accents.
export const MAGENTA = ramp5('#40085c', '#8800b0', '#d400ff', '#e878ff', '#f8d0ff');
export const BLUE = ramp5('#0c1860', '#1c38b0', '#3a6bff', '#88a8ff', '#d8e0ff');

/** Polished metal. */
export const CHROME = ramp5('#20244c', '#4a5078', '#9aa6c8', '#ccd4ec', '#f0f4ff');
/** Dull, unlit metal. */
export const STEEL = ramp5('#18182c', '#343850', '#585e78', '#8088a0', '#b0b8c8');

/** Background darks. Backgrounds stay under ~35% brightness so sprites pop. */
export const VOID = ramp({
  void: '#0d0221',
  indigo: '#261447',
  grid: '#541388',
  haze: '#8a2ab0',
});

/** The flat base hues by name, for code that just needs "the cyan". */
export const HUES = ramp({
  pink: '#ff2a9d',
  magenta: '#d400ff',
  orange: '#ff6c11',
  yellow: '#f9c80e',
  mint: '#3dffb0',
  cyan: '#2de2e6',
  blue: '#3a6bff',
  violet: '#9d4dff',
  white: '#ffffff',
});

/** Menu windows and HUD. */
export const UI = ramp({
  windowTop: '#541388',
  windowBottom: '#0d0221',
  border: '#f0f4ff',
  borderOuter: '#9d4dff',
  borderShade: '#261447',
  text: '#f8f8f8',
  textDim: '#9aa6c8',
  textGold: '#f9c80e',
  textDebug: '#3dffb0',
  textPink: '#ff2a9d',
  textCyan: '#2de2e6',
  cursor: '#f8f8f8',
  select: '#ff2a9d',
  barBack: '#180830',
  barFill: '#2de2e6',
  barHigh: '#b0f8f8',
  barWarn: '#ff2a9d',
  shadow: '#000000',
});

// --- Wyrdham's materials (docs/art-direction.md → Palette) ---
export const MEADOW = ramp5('#285018', '#488828', '#6cb040', '#98d060', '#c8e890');
export const FOREST = ramp5('#0c3018', '#185828', '#2c7838', '#48a050', '#78c870');
export const WATER = ramp5('#103060', '#2060a0', '#3890d0', '#70b8e8', '#b8e0f8');
export const ROCK = ramp5('#383430', '#605850', '#8c8478', '#b0a898', '#d8d0c0');
export const THATCH = ramp5('#604010', '#a87820', '#e0b040', '#f0d070', '#f8e8a8');
export const OAK = ramp5('#301808', '#583010', '#885028', '#b07840', '#d0a068');
export const WATTLE = ramp5('#585038', '#a09070', '#d8c8a0', '#e8dcc0', '#f8f0e0');
export const MADDER = ramp5('#480c08', '#881c10', '#c03828', '#e06850', '#f8a890');
export const WOAD = ramp5('#101c48', '#203878', '#3858a8', '#6888d0', '#a8c0f0');
export const IRON = ramp5('#282c38', '#586070', '#98a0b0', '#c0c8d8', '#e8f0f8');
export const GOLDLEAF = ramp5('#584008', '#a87810', '#f0c030', '#f8e070', '#f8f8c0');
export const SNOW = ramp5('#506888', '#88a8c8', '#b0c8e0', '#e8f0f8', '#f8f8f8');
export const WIGHT = ramp5('#104838', '#289870', '#70e0b0', '#a8f8d0', '#e0f8f0');
export const FROST = ramp5('#184868', '#4898c0', '#a0e0f8', '#d0f0f8', '#f8f8f8');
export const FLAME = ramp5('#681808', '#c04010', '#f87820', '#f8b040', '#f8e888');
export const SKIN = ramp5('#683828', '#b87858', '#f0b890', '#f8d0b0', '#f8e8d8');
/** UI vellum: edge, shade, base, light. */
export const VELLUM = ramp({
  edge: '#a08858',
  shade: '#d8c898',
  base: '#f0e4c0',
  light: '#f8f0d8',
});
/** UI ink: text and frames. Never pure black. */
export const INK = snes('#382818');

/** Every named ramp, for the gallery and the quantization test. Append new ramps here. */
export const RAMPS: Readonly<Record<string, Ramp>> = {
  PINK,
  ORANGE,
  YELLOW,
  MINT,
  CYAN,
  VIOLET,
  MAGENTA,
  BLUE,
  CHROME,
  STEEL,
  VOID,
  HUES,
  UI,
  MISC: { OUTLINE, WHITE, BLACK },
  MEADOW,
  FOREST,
  WATER,
  ROCK,
  THATCH,
  OAK,
  WATTLE,
  MADDER,
  WOAD,
  IRON,
  GOLDLEAF,
  SNOW,
  WIGHT,
  FROST,
  FLAME,
  SKIN,
  VELLUM,
};

// App icons composed from the game's own sprites and palette, so the PWA carries no
// hand-made image files. Pure: returns RGBA buffers.
import game from '../../game.config.json';
import '../../src/art/index';
import { GOLDLEAF, MADDER, MEADOW } from '../../src/gfx/palette';
import { getSpriteEntry, parseHex, type PixelBuffer } from '../../src/gfx/sprite';

export type IconStyle =
  /** Full-bleed square (PWA "any", apple-touch-icon, favicon). */
  | 'square'
  /** Same art inside the 80% maskable safe zone, the backdrop running to the edges. */
  | 'maskable';

/** The icon's field: meadow green, to the edges (also the Android adaptive background). */
export const ICON_BG = MEADOW.base;
/** Behind the splash: the theme colour, as in the manifest, index.html and capacitor.config.ts. */
export const SPLASH_BG = game.themeColor;

/** The scene is drawn on a 64×64 "art pixel" grid; maskable icons add a margin around it. */
const ART = 64;
const MARGIN: Record<IconStyle, number> = { square: 0, maskable: 8 };
/** The shield's centre row and the hall's top row on the art grid: the horns clear the rim. */
const SHIELD_CY = 33;
const SHIELD_R = 30;
const HALL_Y = 7;

type Rgb = readonly [number, number, number];

function rgb(hex: string): Rgb {
  const c = parseHex('icon', hex);
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}

function put(dst: PixelBuffer, x: number, y: number, c: Rgb): void {
  if (x < 0 || y < 0 || x >= dst.w || y >= dst.h) return;
  const i = (y * dst.w + x) * 4;
  dst.data[i] = c[0];
  dst.data[i + 1] = c[1];
  dst.data[i + 2] = c[2];
  dst.data[i + 3] = 255;
}

/** Copies `src` onto `dst` at (ox, oy), each source pixel `k`×`k` art pixels. */
function blit(dst: PixelBuffer, src: PixelBuffer, ox: number, oy: number, k = 1): void {
  for (let y = 0; y < src.h * k; y++) {
    for (let x = 0; x < src.w * k; x++) {
      const j = (Math.floor(y / k) * src.w + Math.floor(x / k)) * 4;
      if ((src.data[j + 3] ?? 0) === 0) continue;
      put(dst, ox + x, oy + y, [src.data[j] ?? 0, src.data[j + 1] ?? 0, src.data[j + 2] ?? 0]);
    }
  }
}

// Tufts of darker and lighter grass, so the field is not a flat fill. Art-pixel coordinates.
const TUFTS: readonly (readonly [number, number, boolean])[] = [
  [4, 6, false],
  [57, 4, true],
  [2, 30, true],
  [60, 33, false],
  [5, 58, false],
  [30, 61, true],
  [58, 59, true],
  [31, 1, false],
];

/**
 * `ui_shield` is 52 px across and the hall would hide it, so the icon's shield is the same
 * design drawn larger: ink edge, gold rim, madder boards lit from the top-left.
 */
function shieldDisc(dst: PixelBuffer, cx: number, cy: number): void {
  const edge = rgb(MADDER.outline);
  const rim = [rgb(GOLDLEAF.light), rgb(GOLDLEAF.base), rgb(GOLDLEAF.dark)] as const;
  const board = [rgb(MADDER.light), rgb(MADDER.base), rgb(MADDER.dark)] as const;
  for (let y = -SHIELD_R; y < SHIELD_R; y++) {
    for (let x = -SHIELD_R; x < SHIELD_R; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > SHIELD_R) continue;
      // 0 lit, 1 plain, 2 shaded: by how far the pixel is down the top-left to bottom-right diagonal.
      const lit = x + y < -SHIELD_R / 2 ? 0 : x + y > SHIELD_R / 2 ? 2 : 1;
      let c: Rgb;
      if (d > SHIELD_R - 1) c = edge;
      else if (d > SHIELD_R - 4) c = rim[lit];
      else if (d > SHIELD_R - 5) c = edge;
      else c = (x + SHIELD_R) % 9 === 0 ? board[2] : board[lit === 0 ? 0 : 1];
      put(dst, cx + x, cy + y, c);
    }
  }
}

function sprite(id: string, frame = 0): PixelBuffer {
  const e = getSpriteEntry(id);
  const p = e?.kind === 'grid' ? e.pixels[frame] : undefined;
  if (!p) throw new Error(`icon: sprite "${id}" frame ${frame} is not drawn`);
  return p;
}

/**
 * The 64×64 scene (plus `margin` art pixels of meadow on every side) at 1 px per art
 * pixel: the hall, hearth lit, in front of a round madder shield (art-direction → App icon).
 */
export function renderScene(margin = 0): PixelBuffer {
  const size = ART + margin * 2;
  const img: PixelBuffer = { w: size, h: size, data: new Uint8ClampedArray(size * size * 4) };
  const bg = rgb(ICON_BG);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) put(img, x, y, bg);
  // Tufts spread into the margin too, so a maskable icon has no bare ring.
  const k = size / ART;
  for (const [x, y, light] of TUFTS) {
    const c = rgb(light ? MEADOW.light : MEADOW.dark);
    const tx = Math.round(x * k);
    const ty = Math.round(y * k);
    put(img, tx, ty, c);
    put(img, tx + 1, ty - 1, c);
    put(img, tx + 2, ty, c);
  }
  shieldDisc(img, margin + ART / 2, margin + SHIELD_CY);
  const hall = sprite('bld_hall', 1);
  blit(img, hall, margin + (ART - hall.w) / 2, margin + HALL_Y);
  return img;
}

/** Nearest-neighbor upscale by an integer factor: keeps the pixel art crisp. */
function upscale(src: PixelBuffer, k: number): PixelBuffer {
  const w = src.w * k;
  const h = src.h * k;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const j = (Math.floor(y / k) * src.w + Math.floor(x / k)) * 4;
      data.set(src.data.subarray(j, j + 4), (y * w + x) * 4);
    }
  }
  return { w, h, data };
}

/** Area-average downscale, for sizes that are not an integer multiple of the art grid. */
function downscale(src: PixelBuffer, size: number): PixelBuffer {
  const data = new Uint8ClampedArray(size * size * 4);
  const f = src.w / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const x0 = x * f;
      const y0 = y * f;
      const acc = [0, 0, 0, 0];
      let total = 0;
      for (let sy = Math.floor(y0); sy < Math.min(src.h, Math.ceil(y0 + f)); sy++) {
        const wy = Math.min(sy + 1, y0 + f) - Math.max(sy, y0);
        for (let sx = Math.floor(x0); sx < Math.min(src.w, Math.ceil(x0 + f)); sx++) {
          const wgt = wy * (Math.min(sx + 1, x0 + f) - Math.max(sx, x0));
          const j = (sy * src.w + sx) * 4;
          for (let c = 0; c < 4; c++) acc[c] = (acc[c] ?? 0) + (src.data[j + c] ?? 0) * wgt;
          total += wgt;
        }
      }
      const i = (y * size + x) * 4;
      for (let c = 0; c < 4; c++) data[i + c] = Math.round((acc[c] ?? 0) / total);
    }
  }
  return { w: size, h: size, data };
}

/** Renders a `size`×`size` opaque RGBA icon. */
export function renderIcon(size: number, style: IconStyle): PixelBuffer {
  const scene = renderScene(MARGIN[style]);
  const big = upscale(scene, Math.max(1, Math.ceil(size / scene.w)));
  return big.w === size ? big : downscale(big, size);
}

/** Launcher and splash art for the native shells, besides the plain `square` icon. */
export type NativeStyle =
  | 'square'
  /** Android legacy round launcher: the maskable art cut to a circle. */
  | 'round'
  /** Android adaptive foreground: the scene inside the 66% safe zone, transparent around it. */
  | 'foreground'
  /** Launch screen, any aspect: the scene small and centred on the background color. */
  | 'splash';

const NATIVE_FILL: Record<'foreground' | 'splash', number> = { foreground: 0.6, splash: 0.4 };

/** Renders a `w`×`h` RGBA launcher icon or splash for the iOS and Android projects. */
export function renderNativeAsset(w: number, h: number, style: NativeStyle): PixelBuffer {
  if (style === 'square') return renderIcon(Math.min(w, h), 'square');
  if (style === 'round') {
    const img = renderIcon(Math.min(w, h), 'maskable');
    const r2 = (img.w / 2) ** 2;
    for (let y = 0; y < img.h; y++) {
      for (let x = 0; x < img.w; x++) {
        if ((x + 0.5 - img.w / 2) ** 2 + (y + 0.5 - img.h / 2) ** 2 > r2)
          img.data[(y * img.w + x) * 4 + 3] = 0;
      }
    }
    return img;
  }
  const out: PixelBuffer = { w, h, data: new Uint8ClampedArray(w * h * 4) };
  if (style === 'splash') {
    const bg = rgb(SPLASH_BG);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(out, x, y, bg);
  }
  const target = Math.min(w, h) * NATIVE_FILL[style];
  // Whole multiples of the art grid stay crisp; tiny densities fall back to averaging.
  const size = target >= ART ? Math.floor(target / ART) * ART : Math.round(target);
  blit(out, renderIcon(size, 'square'), Math.floor((w - size) / 2), Math.floor((h - size) / 2));
  return out;
}

// Still ad images from capture.mjs frames:
//   node tools/ads/stills.mjs [rawDir] [outDir]      (dev server running)
// Every shot is composed at logical resolution and scaled by a whole number, in the
// sizes ad platforms ask for: 1200x1200, 1200x1500, 1200x628 and 1080x1920. The logo
// is the game's own (`logoCanvas()`), on vellum; text is the game's font.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { SLUG } from '../release/config.mjs';

const BASE = process.env.SHOT_URL ?? 'http://localhost:5141';
const RAW = process.argv[2] ?? 'store/ads/raw';
const OUT = process.argv[3] ?? 'store/ads/stills';

/**
 * [name, clip, frame, focus y]: the frame row the crop centers on when it can't show it all.
 * The clips are clips.mjs's (the Dev moments); a still is made for each one captured.
 */
const SHOTS = [
  ['street', 'street', 300, 190],
  ['winter', 'winter', 420, 190],
  ['raid', 'raid', 420, 190],
  ['skarde', 'skarde', 480, 190],
  ['wyrm', 'wyrm', 420, 190],
];
/** The pitch line under every still, and the second line on the landscape one. */
const PITCH = ['PLAY FREE. NO ADS.', 'A FIVE-MINUTE REIGN'];

const png = (clip, frame) =>
  `data:image/png;base64,${readFileSync(`${RAW}/${clip}/${String(frame).padStart(5, '0')}.png`).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 240, height: 427 } });
await page.goto(`${BASE}/?mute`);
mkdirSync(OUT, { recursive: true });

for (const [name, clip, frame, focus] of SHOTS) {
  if (!existsSync(`${RAW}/${clip}`)) {
    console.log(`skipped ${name}: no ${RAW}/${clip} (node tools/ads/capture.mjs ${clip})`);
    continue;
  }
  const images = await page.evaluate(
    async ({ shotUrl, focus, pitch }) => {
      const [{ drawText }, { logoCanvas }, { GOLDLEAF, INK, VELLUM }] = await Promise.all([
        import('/src/gfx/font.ts'),
        import('/src/ui/index.ts'),
        import('/src/gfx/palette.ts'),
      ]);
      const load = (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.src = url;
        });
      const shot = await load(shotUrl);
      const logo = logoCanvas();
      const text = (ctx, str, x, y, scale, color) =>
        drawText(ctx, str, x, y, { scale, align: 'center', color, shadow: false });
      const canvas = (w, h) => {
        const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
        c.getContext('2d').imageSmoothingEnabled = false;
        return c;
      };
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      // The band holds the name alone: the logo's lettering is its last WORD rows (the
      // helmet above it would leave a square shot no room for the game).
      const WORD = 31;
      const HEAD = 41;
      const FOOT = 28;
      const vellum = (ctx, x, y, w, h) => {
        ctx.fillStyle = VELLUM.base;
        ctx.fillRect(x, y, w, h);
      };

      /** Logo band, gameplay window, pitch band: nothing covers the action. */
      function banded(w, h) {
        const c = canvas(w, h);
        const ctx = c.getContext('2d');
        const gh = h - HEAD - FOOT;
        const sy = clamp(Math.round(focus - gh / 2), 0, shot.height - gh);
        ctx.drawImage(shot, 0, sy, w, gh, 0, HEAD, w, gh);
        vellum(ctx, 0, 0, w, HEAD);
        ctx.drawImage(
          logo,
          0,
          logo.height - WORD,
          logo.width,
          WORD,
          Math.round((w - logo.width) / 2),
          Math.round((HEAD - WORD) / 2),
          logo.width,
          WORD,
        );
        vellum(ctx, 0, h - FOOT, w, FOOT);
        ctx.fillStyle = INK;
        ctx.fillRect(0, HEAD - 1, w, 1);
        ctx.fillRect(0, h - FOOT, w, 1);
        text(ctx, pitch[0], w / 2, h - FOOT + 10, 1, INK);
        return c;
      }

      /** Landscape: the whole logo and the pitch on the left, gameplay on the right. */
      function landscape(w, h) {
        const c = canvas(w, h);
        const ctx = c.getContext('2d');
        const gw = 180;
        const pw = w - gw;
        const sy = clamp(Math.round(focus - h / 2), 0, shot.height - h);
        ctx.drawImage(shot, (240 - gw) / 2, sy, gw, h, pw, 0, gw, h);
        vellum(ctx, 0, 0, pw, h);
        ctx.drawImage(logo, Math.round((pw - logo.width) / 2), 18);
        ctx.fillStyle = INK;
        ctx.fillRect(pw - 1, 0, 1, h);
        text(ctx, pitch[0], pw / 2, 152, 1, INK);
        text(ctx, pitch[1], pw / 2, 176, 1, GOLDLEAF.dark);
        return c;
      }

      /** Whole-number upscale, then a smooth resize only if the target isn't a multiple. */
      function scaled(src, k, w, h) {
        const big = canvas(src.width * k, src.height * k);
        big.getContext('2d').drawImage(src, 0, 0, big.width, big.height);
        if (big.width === w && big.height === h) return big.toDataURL();
        const out = canvas(w, h);
        const ctx = out.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Cover: the fractional row or two that doesn't fit is cropped evenly.
        const s = Math.max(w / big.width, h / big.height);
        const dw = big.width * s;
        const dh = big.height * s;
        ctx.drawImage(big, (w - dw) / 2, (h - dh) / 2, dw, dh);
        return out.toDataURL();
      }

      return {
        '1x1': scaled(banded(240, 240), 5, 1200, 1200),
        '4x5': scaled(banded(240, 300), 5, 1200, 1500),
        '9x16': scaled(banded(240, 427), 9, 1080, 1920),
        '191x100': scaled(landscape(400, 209), 3, 1200, 628),
      };
    },
    {
      shotUrl: png(clip, frame),
      focus,
      pitch: PITCH,
    },
  );
  for (const [size, url] of Object.entries(images)) {
    const file = `${OUT}/${SLUG}-${name}-${size}.png`;
    writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    console.log(file);
  }
}
await browser.close();

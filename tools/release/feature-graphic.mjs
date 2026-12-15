// Composes the Play Store feature graphic (1024×500) from the Android screenshots and the
// game's own logo. Run after tools/release/screenshots.mjs, with the dev server up:
//   node tools/release/feature-graphic.mjs
// The shot names are screenshots.mjs's; the logo comes from `logoCanvas()`, so nothing
// here depends on where a screen happens to draw it.
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

const BASE = process.env.SHOT_URL ?? 'http://localhost:5141';
// Inlined as data URLs: the page is the dev server's, which can't read the store folder.
const shot = (name) =>
  `data:image/png;base64,${readFileSync(new URL(`../../store/screenshots/android/${name}.png`, import.meta.url)).toString('base64')}`;
const out = new URL('../../store/screenshots/feature-graphic.png', import.meta.url).pathname;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
await page.goto(`${BASE}/?mute`);
await page.evaluate(
  async ({ back, left, right }) => {
    const [{ logoCanvas }, { INK, VELLUM }] = await Promise.all([
      import('/src/ui/index.ts'),
      import('/src/gfx/palette.ts'),
    ]);
    const logo = logoCanvas();
    const K = 2;
    const big = Object.assign(document.createElement('canvas'), {
      width: logo.width * K,
      height: logo.height * K,
    });
    const ctx = big.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(logo, 0, 0, big.width, big.height);
    const style = document.createElement('style');
    style.textContent = `
      * { margin: 0; image-rendering: pixelated; }
      body { width: 1024px; height: 500px; overflow: hidden; background: ${INK}; }
      #fg { position: fixed; inset: 0; z-index: 10; overflow: hidden; background: ${INK}; }
      /* The middle of a town, large and dimmed, as the field. */
      .bg { position: absolute; inset: 0; background: url(${back}) 50% 42% / 1400px auto; opacity: 0.55; }
      .page { position: absolute; left: 36px; top: 96px; width: ${big.width + 48}px; height: ${big.height + 76}px;
              background: ${VELLUM.base}; border: 4px solid ${INK}; box-shadow: 0 8px 0 ${INK}; }
      .logo { position: absolute; left: 60px; top: 132px; }
      .phone { position: absolute; width: 214px; height: 380px; border: 4px solid ${INK}; border-radius: 14px;
               background-size: cover; box-shadow: 0 10px 0 ${INK}; }
      .a { left: 560px; top: 78px; transform: rotate(-5deg); background-image: url(${left}); }
      .b { left: 782px; top: 46px; transform: rotate(4deg); background-image: url(${right}); }`;
    document.head.appendChild(style);
    const fg = document.createElement('div');
    fg.id = 'fg';
    fg.innerHTML =
      '<div class="bg"></div><div class="page"></div><div class="phone a"></div><div class="phone b"></div>';
    big.className = 'logo';
    fg.appendChild(big);
    document.body.appendChild(fg);
  },
  { back: shot('1-street'), left: shot('2-raid'), right: shot('4-wyrm') },
);
await page.waitForTimeout(500);
await page.screenshot({ path: out });
await browser.close();
console.log(out);

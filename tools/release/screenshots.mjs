// Store screenshots from the dev server: `npx vite --port 5141` then
// `node tools/release/screenshots.mjs [outDir]` (`SHOT_URL=http://localhost:<port>` for
// a server on another port). Dev flags (?t, ?god, ?save) and the
// `window.__scene` / `window.__game` hooks only exist in dev builds, which is why this
// doesn't run against `dist/`.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import process from 'node:process';
import { installBot } from '../autopilot.mjs';

const BASE = process.env.SHOT_URL ?? 'http://localhost:5141';
const OUT = process.argv[2] ?? 'store/screenshots';

// One set per store slot. The game scales in whole device pixels, so a set's look depends
// only on its pixel size: the tablet sets are larger, not just relabelled.
const SIZES = {
  // App Store 6.9" (1290x2796).
  ios: { width: 430, height: 932 },
  // Play phone (1080x1920). Play wants 9:16 or 16:9, each side 320 to 3840 px, 2 to 8 shots.
  android: { width: 360, height: 640 },
  // Play 7-inch tablet (1440x2560) and 10-inch tablet (2160x3840): 9:16, each side
  // 1080 to 7680 px. Play asks for both before it lists the app as fit for tablets.
  'android-tablet7': { width: 720, height: 1280, scale: 2 },
  'android-tablet10': { width: 1080, height: 1920, scale: 2 },
  // App Store 13" iPad (2064x2752).
  ipad: { width: 1032, height: 1376, scale: 2 },
};

/** Taps the top scene's item `id` once it is laid out (ids: docs/tech-stack.md → "Dev hooks"). */
async function tap(page, id) {
  const handle = await page.waitForFunction(
    (id) => {
      const it = window.__scene?.items().find((i) => i.id === id);
      return it ? { x: it.cssX, y: it.cssY } : null;
    },
    id,
    { timeout: 20_000 },
  );
  const at = await handle.jsonValue();
  // Menus ignore input for a moment after they open.
  await page.waitForTimeout(300);
  await page.touchscreen.tap(at.x, at.y);
}

const sceneIs = (page, name) =>
  page.waitForFunction((n) => window.__scene?.name() === n, name, { timeout: 20_000 });

/**
 * [name, query, seconds the bot plays before the shot | null for a menu, what to tap then].
 * `shire=&t=` is the dev jump: the expert bot has played the reign up to that second
 * (docs/design.md → "Dev moments"). The store page's six, in store order: four shires in
 * four seasons, two terrors, one sheet and one menu.
 */
const SHOTS = [
  ['1-kingsburh', 'shire=kingsburh&t=380&god&save=all', 3],
  ['2-skarde', 'shire=saltmere&t=336&god&save=all', 4],
  ['3-winter', 'shire=holloway&t=288&god&save=all', 4],
  ['4-charter', 'shire=twyford&t=262&god&save=all', 3, ['charter']],
  ['5-wyrm', 'shire=wyrmfell&t=335&god&save=all', 1],
  ['6-shires', 'save=all', null, ['play']],
];

const browser = await chromium.launch();
for (const [platform, { scale = 3, ...viewport }] of Object.entries(SIZES)) {
  // SHOT_PLATFORM=ipad retakes one platform's set.
  if (process.env.SHOT_PLATFORM && platform !== process.env.SHOT_PLATFORM) continue;
  mkdirSync(`${OUT}/${platform}`, { recursive: true });
  for (const [name, query, seconds, taps = []] of SHOTS) {
    // SHOT_ONLY=title retakes just the shots whose name contains it.
    if (process.env.SHOT_ONLY && !name.includes(process.env.SHOT_ONLY)) continue;
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: scale,
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`${BASE}/?mute&${query}`);
    if (seconds === null) {
      await sceneIs(page, 'TitleScene');
    } else {
      await page.waitForFunction(() => !!window.__game?.world);
      await page.evaluate(installBot, {});
      await page.waitForTimeout(seconds * 1000);
    }
    for (const id of taps) await tap(page, id);
    // Logos drop in and sheets slide up: let them land.
    if (seconds === null || taps.length) await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/${platform}/${name}.png` });
    console.log(platform, name);
    await ctx.close();
  }
}
await browser.close();

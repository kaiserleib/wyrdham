import { expect, test } from '@playwright/test';
import {
  collectErrors,
  pausePoint,
  probe,
  tapItem,
  waitForScene,
  type WorldProbe,
} from './helpers';

// Title → PLAY → the shire map → Meadowham → the reign's clock runs → pause and resume → the reign ends → results,
// all by touch. `?mute` keeps it silent, `?save=fresh` keeps it off the stored save,
// `?seed=` makes every run the same game.
// The town is still empty: the e2e ticket adds building, a petition and a doom.
const URL = '/?mute&save=fresh&seed=e2e';

test('boots to the title without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await waitForScene(page, 'TitleScene');
  expect(errors).toEqual([]);
});

test('title to play: the clock runs, pause and resume', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(URL);
  await tapItem(page, 'TitleScene', 'play');
  await tapItem(page, 'ShireScene', 'meadowham');
  await waitForScene(page, 'GameScene');

  const start = (await probe(page)) as WorldProbe;
  expect(start.phase).toBe('play');
  expect(start.year).toBe(1);
  expect(start.season).toBe(0);
  expect(start.folk).toBeGreaterThan(0);
  expect(start.food).toBeGreaterThan(0);
  // The charter is read first, and holds the clock until BEGIN THE REIGN is tapped.
  await tapItem(page, 'GameScene', 'begin');
  await expect
    .poll(async () => ((await probe(page)) as WorldProbe).tick, { timeout: 5000 })
    .toBeGreaterThan(start.tick + 30);
  expect(((await probe(page)) as WorldProbe).time).toBeGreaterThan(start.time);

  // Pause from the top bar's button: the sim stops. Resume: it runs again.
  const pause = await pausePoint(page);
  await page.touchscreen.tap(pause.x, pause.y);
  await waitForScene(page, 'PauseOverlay');
  const frozen = (await probe(page)) as WorldProbe;
  await page.waitForTimeout(400);
  expect(((await probe(page)) as WorldProbe).tick).toBe(frozen.tick);
  await tapItem(page, 'PauseOverlay', 'resume');
  await waitForScene(page, 'GameScene');
  await expect
    .poll(async () => ((await probe(page)) as WorldProbe).tick, { timeout: 5000 })
    .toBeGreaterThan(frozen.tick + 10);

  expect(errors).toEqual([]);
});

test('?t= jumps into the reign; the last Yule shows the judgement, and RULE AGAIN starts over', async ({
  page,
}) => {
  const errors = collectErrors(page);
  // Five seconds before the last Yule.
  await page.goto(`${URL}&t=295`);
  await waitForScene(page, 'GameScene');
  const late = (await probe(page)) as WorldProbe;
  expect(late.time).toBeGreaterThanOrEqual(295);
  await waitForScene(page, 'ResultsOverlay', 15_000);
  const end = (await probe(page)) as WorldProbe;
  expect(end.phase).toBe('over');
  expect(end.year).toBe(5);
  expect(end.season).toBe(3);
  await tapItem(page, 'ResultsOverlay', 'retry');
  await waitForScene(page, 'GameScene');
  const again = (await probe(page)) as WorldProbe;
  expect(again.phase).toBe('play');
  expect(again.time).toBeLessThan(10);
  expect(errors).toEqual([]);
});

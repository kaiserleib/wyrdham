import { expect, test, type Page } from '@playwright/test';
import {
  begin,
  collectErrors,
  heirloomRows,
  itemIds,
  lastWyrdSeed,
  pausePoint,
  probe,
  readClock,
  reignLand,
  sceneName,
  setStore,
  sheetButtons,
  shireBanners,
  skipTutorial,
  startReign,
  tapItem,
  tapPlot,
  tapSheet,
  town,
  waitForBars,
  waitForItem,
  waitForScene,
  wyrdName,
  type WorldProbe,
} from './helpers';

// The real game by touch (and once by keys): title → shire map → a reign → building,
// dooms, speed, pause → the judgement. `?mute` keeps it silent, `?save=fresh` keeps it
// off the stored save, `?seed=` makes every run the same reign.
const URL = '/?mute&save=fresh&seed=e2e';
const PAGE_ONE = ['meadowham', 'barrowdown', 'saltmere', 'ettinmoor', 'wyrmfell'];
const PAGE_TWO = ['fenwick', 'holloway', 'twyford', 'grimsdyke', 'kingsburh'];
const SHIRES = [...PAGE_ONE, ...PAGE_TWO];
/** What the shire map lays out besides a page's five banners. */
const MAP_REST = ['wyrdmark', 'prev', 'next', 'back'];
/** An empty meadow plot of Meadowham, clear of the hall (3..4, 5..6). */
const PLOT = { tx: 2, ty: 3 };
const COT_WOOD = 10;
const FEAST_FOOD = 30;

const world = async (page: Page): Promise<WorldProbe> => (await probe(page)) as WorldProbe;

test('boots to the title without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await waitForScene(page, 'TitleScene');
  expect(errors).toEqual([]);
});

test('title → shires → Meadowham: the charter holds the clock until BEGIN', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(URL);
  await tapItem(page, 'TitleScene', 'play');
  await waitForScene(page, 'ShireScene');

  // A new player: Meadowham open, the other nine locked.
  const banners = await shireBanners(page);
  expect(banners.map((b) => b.id)).toEqual(SHIRES);
  expect(banners.map((b) => b.locked)).toEqual([false, ...SHIRES.slice(1).map(() => true)]);
  // The map opens on the page of the newest open shire: the first.
  expect(await itemIds(page)).toEqual([...PAGE_ONE, ...MAP_REST]);
  // A locked banner says no and stays on the map.
  await tapItem(page, 'ShireScene', 'barrowdown');
  await page.waitForTimeout(400);
  await waitForScene(page, 'ShireScene');
  // The second page, where everything is locked too, the Wyrdmark with it; and back.
  await tapItem(page, 'ShireScene', 'next');
  await expect.poll(() => itemIds(page)).toEqual([...PAGE_TWO, ...MAP_REST]);
  await tapItem(page, 'ShireScene', 'kingsburh');
  await tapItem(page, 'ShireScene', 'wyrdmark');
  await page.waitForTimeout(400);
  await waitForScene(page, 'ShireScene');
  await tapItem(page, 'ShireScene', 'prev');
  await expect.poll(() => itemIds(page)).toEqual([...PAGE_ONE, ...MAP_REST]);

  await tapItem(page, 'ShireScene', 'meadowham');
  await waitForScene(page, 'GameScene');
  await waitForItem(page, 'begin');
  const start = await world(page);
  expect(start.phase).toBe('play');
  expect(start.year).toBe(1);
  expect(start.season).toBe(0);
  expect(start.folk).toBeGreaterThan(0);
  expect(start.food).toBeGreaterThan(0);
  expect((await town(page)).shire).toBe('meadowham');

  // The charter is read first: the clock is stopped while it is up.
  await page.waitForTimeout(500);
  const held = await world(page);
  expect(held.tick).toBe(start.tick);
  expect(held.time).toBe(0);

  // BEGIN, and Wuffa's first errand comes up on its own sheet: the reign waits while it is read.
  await tapSheet(page, 'begin');
  await waitForItem(page, 'errandok');
  expect((await sheetButtons(page)).sheet).toBe('errand');
  const told = await world(page);
  await page.waitForTimeout(500);
  expect((await world(page)).tick).toBe(told.tick);
  await tapSheet(page, 'errandok');
  await waitForBars(page);
  await expect.poll(async () => (await world(page)).tick, { timeout: 5000 }).toBeGreaterThan(30);
  // The town is live, and the tutorial's first errand holds the calendar until a cot stands.
  expect((await world(page)).time).toBe(0);
  await skipTutorial(page);
  await expect.poll(async () => (await world(page)).time, { timeout: 5000 }).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('tap a meadow plot, pick Cot, RAISE; a second tap opens the building card', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(URL);
  await startReign(page, 'meadowham');
  await begin(page);

  const before = await town(page);
  await tapPlot(page, PLOT.tx, PLOT.ty);
  await waitForItem(page, 'raise');
  expect((await sheetButtons(page)).sheet).toBe('drawer');
  await tapSheet(page, 'cot');
  await tapSheet(page, 'raise');
  await waitForBars(page);

  const after = await town(page);
  expect(after.buildings.length).toBe(before.buildings.length + 1);
  expect(after.buildings.at(-1)).toEqual({ kind: 'cot', ...PLOT });
  expect(after.wood).toBe(before.wood - COT_WOOD);

  await tapPlot(page, PLOT.tx, PLOT.ty);
  await waitForItem(page, 'raze');
  expect((await sheetButtons(page)).sheet).toBe('building');
  // The ✕ puts the card away and the town is as it was.
  await tapSheet(page, 'close');
  await waitForBars(page);
  expect((await town(page)).buildings.length).toBe(after.buildings.length);
  expect(errors).toEqual([]);
});

test('DOOMS: Feast follows the food store; SPEED doubles the clock', async ({ page }) => {
  const errors = collectErrors(page);
  // `?perf` counts the loop's updates for the speed check; it draws nothing.
  await page.goto(`${URL}&perf`);
  await startReign(page, 'meadowham');
  // The clock is measured below: no errand may hold it.
  await skipTutorial(page);
  // No errand, so no errand sheet to wait for: the stores are set by hand just after BEGIN.
  await tapSheet(page, 'begin');
  await waitForBars(page);
  const feast = async (): Promise<boolean | undefined> =>
    (await sheetButtons(page)).buttons.find((b) => b.id === 'feast')?.off;

  // Too little food: the row is greyed, and a tap on it proclaims nothing.
  await setStore(page, 'food', FEAST_FOOD - 1);
  await tapSheet(page, 'dooms');
  await waitForItem(page, 'feast');
  expect(await itemIds(page)).toEqual(['feast', 'fyrd', 'geld', 'tithe', 'close']);
  expect(await feast()).toBe(true);
  await tapSheet(page, 'feast');
  await page.waitForTimeout(300);
  expect((await sheetButtons(page)).sheet).toBe('dooms');
  expect((await town(page)).food).toBe(FEAST_FOOD - 1);
  expect((await town(page)).feastCooldown).toBe(0);
  await tapSheet(page, 'close');
  await waitForBars(page);

  // Enough: the row is live, and the feast is eaten.
  await setStore(page, 'food', FEAST_FOOD + 20);
  await tapSheet(page, 'dooms');
  await waitForItem(page, 'feast');
  expect(await feast()).toBe(false);
  await tapSheet(page, 'feast');
  await waitForBars(page);
  await expect.poll(async () => (await town(page)).feastCooldown).toBeGreaterThan(0);
  expect((await town(page)).food).toBeLessThanOrEqual(20);

  // SPEED: one reign second per second, then two, then one again.
  for (const speed of [1, 2, 1]) {
    const c = await readClock(page, 1000);
    // Every 60 Hz update moves the clock by `speed` sixtieths, and the loop never runs
    // ahead of the wall clock: 2x is twice the steps, not a burst of updates.
    expect(c.time / (c.updates / 60)).toBeCloseTo(speed, 1);
    expect(c.updates / c.wall).toBeLessThan(63);
    // A starved headless browser can deliver frames more than 5 ticks apart, and the loop
    // then drops the backlog by design; otherwise the wall clock must agree as well.
    if (c.gapMax < 80) {
      expect(c.time / c.wall).toBeGreaterThan(speed * 0.9);
      expect(c.time / c.wall).toBeLessThan(speed * 1.1);
    }
    await tapSheet(page, 'speed');
    await page.waitForTimeout(100);
  }
  expect(errors).toEqual([]);
});

test('the pause button freezes the tick; RESUME continues', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(URL);
  await startReign(page, 'meadowham');
  await begin(page);
  await expect.poll(async () => (await world(page)).tick, { timeout: 5000 }).toBeGreaterThan(10);

  const pause = await pausePoint(page);
  await page.touchscreen.tap(pause.x, pause.y);
  await waitForScene(page, 'PauseOverlay');
  const frozen = await world(page);
  await page.waitForTimeout(400);
  expect((await world(page)).tick).toBe(frozen.tick);
  await tapItem(page, 'PauseOverlay', 'resume');
  await waitForScene(page, 'GameScene');
  await expect
    .poll(async () => (await world(page)).tick, { timeout: 5000 })
    .toBeGreaterThan(frozen.tick + 10);
  expect(errors).toEqual([]);
});

test('?shire=meadowham&t=296: the last Yule brings the judgement; RULE AGAIN starts over', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${URL}&shire=meadowham&t=296`);
  await waitForScene(page, 'GameScene');
  expect((await world(page)).time).toBeGreaterThanOrEqual(296);
  await waitForScene(page, 'ResultsOverlay', 15_000);
  const end = await world(page);
  expect(end.phase).toBe('over');

  // A hall that stands earns a torc (at least bronze) and renown; one that fell has its cause.
  const t = await town(page);
  expect(t.shire).toBe('meadowham');
  expect(t.victory).not.toBeNull();
  if (t.victory) {
    expect(end.year).toBe(5);
    expect(end.season).toBe(3);
    expect(t.renown).toBeGreaterThan(0);
  } else {
    expect(t.cause).not.toBe('');
  }
  expect(await itemIds(page)).toEqual(['retry', 'menu']);

  await tapItem(page, 'ResultsOverlay', 'retry');
  await waitForScene(page, 'GameScene');
  const again = await world(page);
  expect(again.phase).toBe('play');
  expect(again.time).toBeLessThan(10);
  expect((await town(page)).shire).toBe('meadowham');
  expect(errors).toEqual([]);
});

test('a jump into a fight before any tap logs nothing: no haptics until the first touch', async ({
  page,
}) => {
  const errors = collectErrors(page, true);
  // Hrimfang lands blows within seconds. Nothing here may touch the page, and that includes
  // `page.evaluate`, which counts as a user gesture: Chromium logs an error for a
  // `navigator.vibrate` before the first one.
  await page.goto('/?mute&shire=wyrmfell&t=336');
  await page.waitForTimeout(8000);
  expect(errors).toEqual([]);
  expect(await sceneName(page)).toBe('GameScene');
});

test('?save=all: ten shires open, ten heirlooms owned, five carried', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=all&seed=e2e');
  await tapItem(page, 'TitleScene', 'heirlooms');
  await waitForScene(page, 'HeirloomsScene');
  const taken = async (): Promise<string[]> =>
    (await heirloomRows(page)).filter((r) => r.taken).map((r) => r.id);
  const rows = await heirloomRows(page);
  expect(rows).toHaveLength(10);
  expect(rows.every((r) => r.owned)).toBe(true);
  expect(await taken()).toEqual(['oldsword', 'writ', 'moothorn', 'linden', 'crown']);
  // Every slot is spoken for: a sixth is refused.
  await tapItem(page, 'HeirloomsScene', 'seedcorn');
  await page.waitForTimeout(300);
  expect(await taken()).toHaveLength(5);
  // Leave the crown behind and there is room for the seed-corn.
  await tapItem(page, 'HeirloomsScene', 'crown');
  await expect.poll(taken).toEqual(['oldsword', 'writ', 'moothorn', 'linden']);
  await tapItem(page, 'HeirloomsScene', 'seedcorn');
  await expect.poll(taken).toEqual(['seedcorn', 'oldsword', 'writ', 'moothorn', 'linden']);
  await tapItem(page, 'HeirloomsScene', 'back');

  await tapItem(page, 'TitleScene', 'play');
  await waitForScene(page, 'ShireScene');
  const banners = await shireBanners(page);
  expect(banners.map((b) => b.id)).toEqual(SHIRES);
  expect(banners.every((b) => !b.locked)).toBe(true);
  // The newest shire is on the second page, so the map opens there.
  await expect.poll(() => itemIds(page)).toEqual([...PAGE_TWO, ...MAP_REST]);
  // The last one really opens.
  await tapItem(page, 'ShireScene', 'kingsburh');
  await waitForScene(page, 'GameScene');
  await waitForItem(page, 'begin');
  expect((await town(page)).shire).toBe('kingsburh');
  expect(errors).toEqual([]);
});

test('the Wyrdmark by touch: type a seed, pick a depth, RULE; RESTART replays the land', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=all');
  await tapItem(page, 'TitleScene', 'play');
  await tapItem(page, 'ShireScene', 'wyrdmark');
  await waitForScene(page, 'WyrdScene');
  // The pad's twelve keys are all there, each a full tap target.
  const ids = await itemIds(page);
  for (const key of ['k0', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8', 'k9', 'del', 'roll']) {
    expect(ids).toContain(key);
  }
  // The die, a slip and its backspace, then six digits: whatever was there shifts out.
  for (const key of ['roll', 'k0', 'k0', 'k4', 'k2', 'k1', 'k9', 'del', 'k7']) {
    await tapItem(page, 'WyrdScene', key);
  }
  // save=all has opened Wyrd 4 and opens on it; one step shallower is Wyrd 3.
  await tapItem(page, 'WyrdScene', 'shallower');
  await tapItem(page, 'WyrdScene', 'rule');
  await waitForScene(page, 'GameScene');
  await waitForItem(page, 'begin');
  const land = await reignLand(page);
  expect(land).toEqual({ seed: 'wyrd-004217-3', name: await wyrdName(page, 4217, 3), depth: 3 });
  expect((await town(page)).shire).toBe('wyrdmark');
  const before = (await town(page)).buildings;

  // RESTART from the pause menu is the same land at the same depth.
  await begin(page);
  const pause = await pausePoint(page);
  await page.touchscreen.tap(pause.x, pause.y);
  await tapItem(page, 'PauseOverlay', 'restart');
  await waitForScene(page, 'GameScene');
  await waitForItem(page, 'begin');
  expect(await reignLand(page)).toEqual(land);
  expect((await town(page)).buildings).toEqual(before);
  expect(errors).toEqual([]);
});

test('the Wyrdmark by keys: digits, Backspace and Enter; a recent seed loads by a tap', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=all');
  await tapItem(page, 'TitleScene', 'play');
  await tapItem(page, 'ShireScene', 'wyrdmark');
  await waitForScene(page, 'WyrdScene');
  await page.waitForTimeout(300);
  // A recent row first (seed 004217 at Wyrd 2), then typed over.
  await tapItem(page, 'WyrdScene', 'r3');
  for (const key of ['r', '9', 'Backspace', '6', '6', '0', '0', '6', '6']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(40);
  }
  await page.keyboard.press('Enter');
  await waitForScene(page, 'GameScene');
  await waitForItem(page, 'begin');
  expect(await reignLand(page)).toEqual({
    seed: 'wyrd-660066-2',
    name: await wyrdName(page, 660066, 2),
    depth: 2,
  });
  expect(errors).toEqual([]);
});

test('?wyrd=4217&depth=2&t=416: the judgement records the seed; RULE AGAIN replays it', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.goto('/?mute&save=all&wyrd=4217&depth=2&t=416');
  await waitForScene(page, 'GameScene', 60_000);
  const land = await reignLand(page);
  expect(land).toEqual({ seed: 'wyrd-004217-2', name: await wyrdName(page, 4217, 2), depth: 2 });
  await waitForScene(page, 'ResultsOverlay', 30_000);
  expect((await town(page)).shire).toBe('wyrdmark');
  // The ladder has the reign under its six digits and its depth, not as seed 0 at depth 1.
  expect(await lastWyrdSeed(page)).toMatchObject({ seed: 4217, depth: 2 });
  expect(await itemIds(page)).toEqual(['retry', 'menu']);

  await tapItem(page, 'ResultsOverlay', 'retry');
  await waitForScene(page, 'GameScene');
  await expect.poll(async () => (await world(page)).phase).toBe('play');
  expect((await world(page)).time).toBeLessThan(10);
  expect(await reignLand(page)).toEqual(land);
  expect(errors).toEqual([]);
});

test('keys only: arrows and Enter raise a cot', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(URL);
  await waitForScene(page, 'TitleScene');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'ShireScene');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'GameScene');
  await waitForItem(page, 'begin');
  await page.waitForTimeout(300);
  // A sheet opened by touch (or by itself) has no highlight: the first Enter shows it.
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sheetButtons(page)).focus).toBe('begin');
  await page.keyboard.press('Enter');
  // Wuffa's first errand: Enter reads it away too.
  await waitForItem(page, 'errandok');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  if ((await itemIds(page)).includes('errandok')) await page.keyboard.press('Enter');
  await waitForBars(page);

  const before = await town(page);
  const hall = before.buildings.find((b) => b.kind === 'hall');
  expect(hall).toBeDefined();
  // The cursor starts on the hall; one plot left of it is meadow.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await waitForItem(page, 'raise');
  // Walk the drawer's buttons to Cot, pick it, and Enter again on RAISE.
  for (let i = 0; i < 12 && (await sheetButtons(page)).focus !== 'cot'; i++) {
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(50);
  }
  expect((await sheetButtons(page)).focus).toBe('cot');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sheetButtons(page)).focus).toBe('raise');
  await page.keyboard.press('Enter');
  await waitForBars(page);

  const after = await town(page);
  expect(after.buildings.at(-1)).toEqual({
    kind: 'cot',
    tx: (hall?.tx ?? 0) - 1,
    ty: hall?.ty ?? 0,
  });
  expect(after.wood).toBe(before.wood - COT_WOOD);
  expect(errors).toEqual([]);
});

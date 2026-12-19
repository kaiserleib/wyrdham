import { expect, type Page } from '@playwright/test';

// Everything here goes through the dev-only hooks `window.__scene`, `window.__game` and
// `window.__perf` (src/main.ts, docs/tech-stack.md → "Dev hooks"), so taps land on real
// item rects instead of hard-coded coordinates.

export interface Point {
  x: number;
  y: number;
}

/** The handful of world fields the smoke test reads. */
export interface WorldProbe {
  tick: number;
  phase: string;
  time: number;
  folk: number;
  food: number;
  year: number;
  season: number;
}

export interface PerfRun {
  frames: number;
  ticks: number;
  sim: number;
  render: number;
  frame: number;
  frameMax: number;
  slowFrames: number;
  intervalMax: number;
  tickP95: number;
  simP95: number;
  renderP95: number;
  frameP95: number;
}

export interface PerfStats {
  fps: number;
  tps: number;
  run: PerfRun;
  entities: number;
  particles: number;
  poolOverflows: number;
  particlesDropped: number;
}

/** What the dev hooks put on `window` (src/main.ts). */
interface Hooks {
  __scene?: {
    name(): string;
    items(): { id: string; cssX: number; cssY: number }[];
  };
  __game?: {
    world: unknown;
    pause(): { cssX: number; cssY: number };
    plot(tx: number, ty: number): { cssX: number; cssY: number } | null;
  };
}

/**
 * Console errors and uncaught exceptions (and warnings, when asked); assert it is empty at
 * the end of a test.
 */
export function collectErrors(page: Page, warnings = false): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    const type = m.type();
    if (type === 'error' || (warnings && type === 'warning')) {
      errors.push(`console ${type}: ${m.text()}`);
    }
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

export function sceneName(page: Page): Promise<string | undefined> {
  return page.evaluate(() =>
    (window as unknown as { __scene?: { name(): string } }).__scene?.name(),
  );
}

export async function waitForScene(page: Page, name: string, timeout = 15_000): Promise<void> {
  await expect.poll(() => sceneName(page), { timeout, message: name }).toBe(name);
}

/** Waits for `scene` to be on top with item `id` laid out, then taps the item's centre. */
export async function tapItem(page: Page, scene: string, id: string): Promise<void> {
  let at: Point | null = null;
  await expect
    .poll(
      async () => {
        at = await page.evaluate(
          ([scene, id]) => {
            const s = (
              window as unknown as {
                __scene?: {
                  name(): string;
                  items(): { id: string; cssX: number; cssY: number }[];
                };
              }
            ).__scene;
            if (!s || s.name() !== scene) return null;
            const it = s.items().find((i) => i.id === id);
            return it ? { x: it.cssX, y: it.cssY } : null;
          },
          [scene, id] as const,
        );
        return at !== null;
      },
      { timeout: 15_000, message: `${scene} item "${id}"` },
    )
    .toBe(true);
  // Menus ignore input for a moment after they open; scene changes run from update().
  await page.waitForTimeout(250);
  const p = at as unknown as Point;
  await page.touchscreen.tap(p.x, p.y);
}

export function probe(page: Page): Promise<WorldProbe | null> {
  return page.evaluate(() => {
    interface W {
      tick: number;
      phase: string;
      run: { time: number };
      town: { folk: number; food: number };
      cal: { year: number; season: number };
    }
    const w = (window as unknown as { __game?: { world: W | null } }).__game?.world;
    if (!w) return null;
    return {
      tick: w.tick,
      phase: w.phase,
      time: w.run.time,
      folk: w.town.folk,
      food: w.town.food,
      year: w.cal.year,
      season: w.cal.season,
    };
  });
}

/** CSS-px centre of the play UI's pause button. */
export function pausePoint(page: Page): Promise<Point> {
  return page.evaluate(() => {
    const p = (
      window as unknown as { __game: { pause(): { cssX: number; cssY: number } } }
    ).__game.pause();
    return { x: p.cssX, y: p.cssY };
  });
}

export function perfStats(page: Page): Promise<PerfStats> {
  return page.evaluate(() => (window as unknown as { __perf(): PerfStats }).__perf());
}

export function perfReset(page: Page): Promise<void> {
  return page.evaluate(() => (window as unknown as { __perf: { reset(): void } }).__perf.reset());
}

/** Ids of the top scene's items: in a reign the open sheet's buttons, else the bars'. */
export function itemIds(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    ((window as unknown as Hooks).__scene?.items() ?? []).map((i) => i.id),
  );
}

/** Taps button `id` of the reign's open sheet (or of the bars when none is open). */
export function tapSheet(page: Page, id: string): Promise<void> {
  return tapItem(page, 'GameScene', id);
}

/** Waits until the reign shows item `id` (a sheet has opened) or, with `shown` false, hides it. */
export async function waitForItem(page: Page, id: string, shown = true): Promise<void> {
  await expect
    .poll(async () => (await itemIds(page)).includes(id), {
      timeout: 5000,
      message: `item "${id}" ${shown ? 'shown' : 'gone'}`,
    })
    .toBe(shown);
}

/** No sheet is open and none is still sliding away: the bars are back and the map is at rest. */
export async function waitForBars(page: Page): Promise<void> {
  await waitForItem(page, 'speed');
  // A closed sheet slides out, and the map slides back, in under a fifth of a second.
  await page.waitForTimeout(300);
}

/**
 * Taps plot (tx, ty) where it is drawn now: `__game.plot` goes through the display's
 * scale, the HUD band above the playfield and the map slide.
 */
export async function tapPlot(page: Page, tx: number, ty: number): Promise<void> {
  const at = await page.evaluate(
    ([tx, ty]) => (window as unknown as Hooks).__game?.plot(tx, ty) ?? null,
    [tx, ty] as const,
  );
  if (!at) throw new Error(`no plot (${tx}, ${ty})`);
  await page.touchscreen.tap(at.cssX, at.cssY);
}

/** The town as the build tests read it. */
export interface TownProbe {
  buildings: { kind: string; tx: number; ty: number }[];
  wood: number;
  food: number;
  silver: number;
  feastCooldown: number;
  shire: string;
  victory: boolean | null;
  cause: string;
  renown: number;
}

export function town(page: Page): Promise<TownProbe> {
  return page.evaluate(() => {
    interface W {
      buildings: { kind: string; tx: number; ty: number }[];
      town: { wood: number; food: number; silver: number };
      moot: { cooldown: Record<string, number> };
      run: { shire: string; victory: boolean | null; cause: string | null; score: number };
    }
    const w = (window as unknown as Hooks).__game?.world as W;
    return {
      buildings: w.buildings.map((b) => ({ kind: b.kind, tx: b.tx, ty: b.ty })),
      wood: w.town.wood,
      food: w.town.food,
      silver: w.town.silver,
      feastCooldown: w.moot.cooldown.feast ?? 0,
      shire: w.run.shire,
      victory: w.run.victory,
      cause: w.run.cause ?? '',
      renown: w.run.score,
    };
  });
}

/** Sets a store directly: only to put the town in the state a test is about. */
export function setStore(page: Page, store: 'food' | 'wood' | 'silver', n: number): Promise<void> {
  return page.evaluate(
    ([store, n]) => {
      const w = (window as unknown as Hooks).__game?.world as { town: Record<string, number> };
      w.town[store] = n;
    },
    [store, n] as const,
  );
}

export interface ClockReading {
  /** Reign seconds that passed. */
  time: number;
  /** Wall seconds it took. */
  wall: number;
  /** 60 Hz loop updates that ran (`__perf`: the page needs `?perf`). */
  updates: number;
  /** Longest gap between two frames, ms. Past 83 the loop drops ticks instead of bursting. */
  gapMax: number;
}

/** Watches the reign's clock for `ms` of wall time, from inside the page, frame to frame. */
export function readClock(page: Page, ms: number): Promise<ClockReading> {
  return page.evaluate(
    (ms) =>
      new Promise<ClockReading>((resolve) => {
        const w = window as unknown as Hooks & { __perf(): PerfStats };
        const time = (): number => (w.__game?.world as { run: { time: number } }).run.time;
        // Both ends are read at the same point of a frame.
        requestAnimationFrame((t0) => {
          const from = time();
          const updates = w.__perf().run.ticks;
          let last = t0;
          let gapMax = 0;
          const tick = (t: number): void => {
            gapMax = Math.max(gapMax, t - last);
            last = t;
            if (t - t0 < ms) {
              requestAnimationFrame(tick);
              return;
            }
            resolve({
              time: time() - from,
              wall: (t - t0) / 1000,
              updates: w.__perf().run.ticks - updates,
              gapMax,
            });
          };
          requestAnimationFrame(tick);
        });
      }),
    ms,
  );
}

/** Starts a reign in `shire` from the title, by touch, and leaves the charter sheet open. */
export async function startReign(page: Page, shire: string): Promise<void> {
  await tapItem(page, 'TitleScene', 'play');
  await waitForScene(page, 'ShireScene');
  // The map opens on the page of the newest open shire: turn back to an earlier one.
  if (!(await itemIds(page)).includes(shire)) await tapItem(page, 'ShireScene', 'prev');
  await tapItem(page, 'ShireScene', shire);
  await waitForScene(page, 'GameScene');
  await waitForItem(page, 'begin');
}

/**
 * The charter's BEGIN: the clock starts. A shire with errands then puts Wuffa's first one
 * up on its own sheet, which stops the reign again: this reads it and sends it away.
 */
export async function begin(page: Page): Promise<void> {
  await tapSheet(page, 'begin');
  await dismissErrand(page);
  await waitForBars(page);
}

/** Taps RIGHT on the errand sheet if one comes up within `timeout` ms; true if it did. */
export async function dismissErrand(page: Page, timeout = 3000): Promise<boolean> {
  const t0 = Date.now();
  while (!(await itemIds(page)).includes('errandok')) {
    if (Date.now() - t0 > timeout) return false;
    await page.waitForTimeout(100);
  }
  await tapSheet(page, 'errandok');
  return true;
}

/**
 * Meadowham without its tutorial: no errand holds the calendar or keeps a building out of
 * the drawer. For tests about the clock and the town, not the errands.
 */
export function skipTutorial(page: Page): Promise<void> {
  return page.evaluate(`import('/src/game/errands/index.ts')
    .then((m) => { m.skipErrands(window.__game.world); })`);
}

// The screens are canvas, so what a menu shows is read from the model it draws
// (src/scenes/models.ts) over the live save. These run as strings: the page imports the
// same modules the game already loaded, and the test runner never tries to resolve them.

/** The shire map's banners: which are locked. */
export function shireBanners(page: Page): Promise<{ id: string; locked: boolean }[]> {
  return page.evaluate(`Promise.all([import('/src/scenes/models.ts'), import('/src/meta/index.ts')])
    .then(([m, meta]) => m.shireRows(meta.getSave()).map((r) => ({ id: r.id, locked: r.locked })))`);
}

/** The heirlooms screen's rows: which are owned, and which the next reign carries. */
export function heirloomRows(
  page: Page,
): Promise<{ id: string; owned: boolean; taken: boolean }[]> {
  return page.evaluate(`Promise.all([import('/src/scenes/models.ts'), import('/src/meta/index.ts')])
    .then(([m, meta]) => m.heirloomList(meta.getSave()).rows
      .map((r) => ({ id: r.id, owned: r.owned, taken: r.taken })))`);
}

/** The reign in play: the world's seed string, the land's name and its Wyrdmark depth (0 if scripted). */
export function reignLand(page: Page): Promise<{ seed: string; name: string; depth: number }> {
  return page.evaluate(() => {
    const w = (window as unknown as Hooks).__game?.world as {
      run: { seed: string };
      shire: { name: string; depth?: number };
    };
    return { seed: w.run.seed, name: w.shire.name, depth: w.shire.depth ?? 0 };
  });
}

/** What the generator makes of a seed: the land's name. */
export function wyrdName(page: Page, seed: number, depth: number): Promise<string> {
  return page.evaluate(
    `import('/src/wyrd/index.ts').then((m) => m.generateWyrdmark(${seed}, ${depth}).name)`,
  );
}

/** The newest seed on the Wyrdmark ladder, or null. */
export function lastWyrdSeed(
  page: Page,
): Promise<{ seed: number; depth: number; renown: number } | null> {
  return page.evaluate(
    `import('/src/meta/index.ts').then((m) => m.wyrdRecent(m.getSave())[0] ?? null)`,
  );
}

/** The open sheet's buttons as drawn: `dim` is the greyed-out look of a choice that can't be made. */
export function sheetButtons(
  page: Page,
): Promise<{ sheet: string; focus: string | null; buttons: { id: string; off: boolean }[] }> {
  return page.evaluate(`import('/src/game/playui/index.ts').then((m) => {
    const host = m.playUi.host(window.__game.world);
    const s = host.current;
    return {
      sheet: s ? s.id : '',
      focus: host.focusId,
      buttons: s ? s.buttons.map((b) => ({ id: b.id, off: b.dim === true || b.state === 'disabled' })) : [],
    };
  })`);
}

// Puts the reeve bot (src/game/bots, through tests/sim/bots.ts) on the controls of a running dev build. `installBot` runs
// inside the page (pass it to Playwright's `page.evaluate`), so it must stay
// self-contained: no imports or closures from this file.
// Used by tools/release/screenshots.mjs and tools/ads/capture.mjs.

/**
 * Lets a god bot give the town's orders and returns nothing; `window.__ad` then holds
 * `{ world(), pin, log }`. `pin = {x, y}` overrides the pointer intent (nothing in this
 * game reads it); `log` collects the `events` named, with the frame they fired on.
 */
export async function installBot({ skill = 'expert', events = [] } = {}) {
  const [{ godBot, SKILLS }, { input }] = await Promise.all([
    import('/tests/sim/bots.ts'),
    import('/src/input/index.ts'),
  ]);
  const bot = godBot(SKILLS[skill] ?? SKILLS.expert);
  const world = () => window.__game.world;
  let started = null;
  const ad = (window.__ad = { world, pin: null, log: [] });
  input.writeIntent = (out) => {
    const w = world();
    if (!w) return;
    if (started !== w) {
      bot.start(w);
      started = w;
    }
    bot.decide(w);
    if (ad.pin) {
      out.targetX = ad.pin.x;
      out.targetY = ad.pin.y;
      out.x = out.y = 0;
    }
  };
  // A petition stops the clock (and the tick that calls the bot): answer it from the event.
  world().events.on('petitionRaised', () => queueMicrotask(() => bot.decide(world())));
  // The spring moot stops it the same way: the bot swears or declines from the event.
  world().events.on('oathsOffered', () => queueMicrotask(() => bot.decide(world())));
  for (const ev of events) {
    world().events.on(ev, () =>
      ad.log.push({ ev, t: +world().run.time.toFixed(2), frame: window.__shots?.() ?? 0 }),
    );
  }
}

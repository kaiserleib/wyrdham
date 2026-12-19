import { expect, test } from '@playwright/test';
import {
  begin,
  collectErrors,
  itemIds,
  probe,
  sceneName,
  startReign,
  tapSheet,
  town,
  type WorldProbe,
} from './helpers';

// A whole reign in the browser with the expert bot giving the orders, at 2x: every year,
// every season, raids, petitions, spring moots, the terror and the judgement, with no console error or
// warning on the way. Three to four minutes a reign, so it is skipped unless `REIGN=1`:
// `REIGN=1 E2E_PORT=5172 npm run e2e -- reign --trace off`.
const SHIRES = (process.env.REIGN_SHIRES ?? 'meadowham,saltmere').split(',');

/** Puts the bot on the controls: the input module calls it once a tick (as tools/autopilot.mjs does). */
const INSTALL_BOT = `Promise.all([import('/tests/sim/bots.ts'), import('/src/input/index.ts')])
  .then(([bots, { input }]) => {
    const bot = bots.reeveBot(bots.SKILLS.expert);
    let started = null;
    input.writeIntent = () => {
      const w = window.__game.world;
      if (!w || w.phase !== 'play') return;
      if (started !== w) {
        bot.start(w);
        started = w;
      }
      bot.decide(w);
    };
  })`;

test.describe('a bot-played reign', () => {
  test.skip(!process.env.REIGN, 'set REIGN=1 to play whole reigns');
  test.setTimeout(600_000);

  for (const shire of SHIRES) {
    test(`${shire}: start to judgement with a clean console`, async ({ page }, info) => {
      test.skip(info.project.name !== 'iphone', 'one device profile is enough');
      const errors = collectErrors(page, true);
      await page.goto(`/?mute&save=all&seed=reign-${shire}`);
      await startReign(page, shire);
      await begin(page);
      await page.evaluate(INSTALL_BOT);
      await tapSheet(page, 'speed');

      let petitions = 0;
      let oaths = 0;
      let most = 0;
      const t0 = Date.now();
      while ((await sceneName(page)) !== 'ResultsOverlay') {
        expect(Date.now() - t0, 'the reign should end').toBeLessThan(540_000);
        // A petition holds the clock until it is answered: by touch, as a player would.
        if ((await itemIds(page)).includes('yes')) {
          await tapSheet(page, 'yes');
          petitions++;
        }
        // So does the spring moot: swear the first oath offered, or none if none is.
        const ids = await itemIds(page);
        if (ids.includes('oathnone')) {
          await tapSheet(page, ids.includes('oath0') ? 'oath0' : 'oathnone');
          oaths++;
        }
        // And each new errand's sheet: read it away.
        if (ids.includes('errandok')) await tapSheet(page, 'errandok');
        most = Math.max(most, (await town(page)).buildings.length);
        await page.waitForTimeout(500);
      }

      const end = (await probe(page)) as WorldProbe;
      const t = await town(page);
      const line =
        `${shire}: ${t.victory ? 'the hall stands' : `fell (${t.cause})`} in year ${end.year}, ` +
        `renown ${t.renown}, ${most} buildings at most, ${petitions} petitions answered, ${oaths} spring moots, ` +
        `${((Date.now() - t0) / 1000).toFixed(0)} s wall`;
      console.log(`REIGN ${line}`);
      info.annotations.push({ type: 'reign', description: line });
      expect(end.phase).toBe('over');
      // The bot really played: a town was raised and the moot was heard.
      expect(most).toBeGreaterThan(10);
      expect(petitions).toBeGreaterThan(0);
      expect(errors).toEqual([]);
    });
  }
});

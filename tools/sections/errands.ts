import '../../src/art';
import { ERRANDS } from '../../src/content/errands';
import { SHIRES } from '../../src/content/shires';
import { skipErrands } from '../../src/game/errands';
import { createGame, type Game } from '../../src/game/game';
import { MODULES } from '../../src/game/modules';
import { playUi } from '../../src/game/playui';
import { startRun } from '../../src/game/rules';
import { counselLines, pushLine, stripOf, tickStrip } from '../../src/game/sheets';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { inputModule } from '../../src/input';
import { useMemorySave } from '../../src/meta';
import { WORLD_W, type ShireId } from '../../src/sim/types';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

type Scripted = keyof typeof ERRANDS;

/** A reign a few seconds old, pinned on errand `index`: nothing steps it, so nothing finishes it. */
function pinned(shire: Scripted, index: number): Game {
  const game = createGame({
    seed: `errands-${shire}-${index}`,
    shire: shire as ShireId,
    modules: MODULES.filter((m) => m !== inputModule),
  });
  const w = game.world;
  // A few seconds in, so no charter opens over the sample.
  startRun(w, 3);
  skipErrands(w);
  w.errand.index = index;
  const strip = stripOf(w);
  if (strip) {
    strip.cur = null;
    strip.queue.length = 0;
  }
  return game;
}

// The errand on the strip (ink, behind a gold lozenge) and the gold pulse on its plots, for
// every errand of the first five shires that lights plots; then old Wuffa saying each
// errand's word as it starts, long ones in two showings.
registerGallerySection('Errands', (root, g) => {
  useMemorySave();
  const zoom = Math.min(g.zoom, 2);
  const views: { game: Game; r: CanvasRenderer }[] = [];
  const add = (title: string, game: Game): Game => {
    const { canvas, ctx } = pixelCanvas(WORLD_W, 400, zoom);
    views.push({ game, r: new CanvasRenderer(ctx) });
    root.append(el('div', { class: 'card' }, canvas, el('div', { text: title })));
    return game;
  };

  root.append(
    el('p', {
      class: 'label',
      text: 'The errand in hand on the strip, and the 1 px gold pulse (1.2 s) on the plots it points at. Built plots and cleared lairs are not lit.',
    }),
  );
  for (const shire of Object.keys(ERRANDS) as Scripted[]) {
    ERRANDS[shire].forEach((e, i) => {
      if (e.plots) add(`${SHIRES[shire].name} ${i + 1}: ${e.text}`, pinned(shire, i));
    });
  }
  add('Meadowham 4: no plots, the strip alone', pinned('meadowham', 3));

  const says = (Object.keys(ERRANDS) as Scripted[]).flatMap((s) =>
    ERRANDS[s].map((e) => e.say ?? ''),
  );
  const wuffa = add('Wuffa, errand after errand', pinned('meadowham', 0));
  let next = 0;

  g.animate((dt) => {
    const strip = stripOf(wuffa.world);
    if (strip) {
      if (!strip.cur) {
        for (const line of counselLines(says[next++ % says.length] as string)) {
          pushLine(strip, line, 'plain', true);
        }
      }
      // Twice as fast as in play: there are forty of them.
      tickStrip(strip, dt * 2);
    }
    for (const v of views) {
      // Nothing steps these worlds; the pulse reads the world's clock.
      v.game.world.time += dt;
      playUi.update(v.game.world, dt);
      v.game.render(v.r, 0);
    }
  });
});

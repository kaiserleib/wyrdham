import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { createGame } from '../../src/game/game';
import { MODULES } from '../../src/game/modules';
import { startRun } from '../../src/game/rules';
import { inputModule } from '../../src/input';
import { WORLD_H, WORLD_W } from '../../src/sim/types';
import { godBot } from '../../tests/sim/bots';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;

// The whole game minus input, running outside the app with the test bot giving orders.
// Feature tickets add sections like this for their own module in isolation.
registerGallerySection('Game (bot)', (root, g) => {
  const game = createGame({
    seed: 'gallery',
    modules: MODULES.filter((m) => m !== inputModule),
  });
  const bot = godBot();
  startRun(game.world, 45);
  bot.start(game.world);
  const { canvas, ctx } = pixelCanvas(WORLD_W, WORLD_H, Math.min(g.zoom, 2));
  const r = new CanvasRenderer(ctx);
  let acc = 0;
  g.animate((dt) => {
    acc = Math.min(acc + dt, 0.1);
    while (acc >= DT) {
      acc -= DT;
      bot.decide(game.world);
      game.step(DT);
    }
    game.render(r, acc / DT);
  });
  root.append(el('div', { class: 'card' }, canvas));
});

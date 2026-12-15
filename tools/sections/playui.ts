import '../../src/art';
import { HOUSES } from '../../src/content/economy';
import { createGame, type Game } from '../../src/game/game';
import { MODULES } from '../../src/game/modules';
import { playUi } from '../../src/game/playui';
import { startRun } from '../../src/game/rules';
import { viewOf } from '../../src/game/view';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { inputModule } from '../../src/input';
import { tileIndex } from '../../src/sim/grid';
import { WORLD_W } from '../../src/sim/types';
import { placeBuilding } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;

function town(seed: string): Game {
  const game = createGame({ seed, modules: MODULES.filter((m) => m !== inputModule) });
  const w = game.world;
  startRun(w, 0);
  placeBuilding(w, 'cot', 1, 6);
  placeBuilding(w, 'well', 2, 7);
  placeBuilding(w, 'farm', 5, 4);
  game.step(DT);
  return game;
}

// The play UI as the reign draws it: the bars on a short and a tall buffer, the build
// drawer with a kind on its card, and the building card for a croft that has been hit.
registerGallerySection('Play UI', (root, g) => {
  const zoom = Math.min(g.zoom, 2);
  const views: { game: Game; r: CanvasRenderer }[] = [];
  const add = (title: string, height: number, setup: (game: Game) => void): void => {
    const game = town(`gallery-${title}`);
    const { canvas, ctx } = pixelCanvas(WORLD_W, height, zoom);
    const r = new CanvasRenderer(ctx);
    r.offsetY = Math.floor((height - 400) / 2);
    // One draw first: the play UI takes its layout from the renderer it is drawn on.
    game.render(r, 0);
    setup(game);
    views.push({ game, r });
    root.append(el('div', { class: 'card' }, canvas, el('div', { text: title })));
  };

  add('bars, 400', 400, (game) => {
    game.world.town.food = 123.7;
    game.world.town.mood = 22;
    playUi.flash(game.world, 'wood');
  });
  add('bars, 520, 2x', 520, (game) => {
    playUi.onKey(game.world, 'KeyF');
    game.world.run.time = 52;
  });
  add('drawer with a card', 520, (game) => {
    const w = game.world;
    viewOf(w).selected = tileIndex(4, 9);
    playUi.drawer(w).open(tileIndex(4, 9));
    playUi.drawer(w).sheet.onButton('well');
  });
  add('drawer, a kind that can not go here', 400, (game) => {
    const w = game.world;
    viewOf(w).selected = tileIndex(1, 8);
    playUi.drawer(w).open(tileIndex(1, 8));
    playUi.drawer(w).sheet.onButton('fisher');
  });
  add('building card: a hurt croft', 400, (game) => {
    const w = game.world;
    const b = w.map.building[tileIndex(1, 6)];
    if (!b) return;
    b.level = 2;
    b.maxHp = HOUSES.hp[1] as number;
    b.hp = Math.round(b.maxHp * 0.4);
    viewOf(w).selected = tileIndex(1, 6);
    playUi.card(w).open(b);
  });
  add('building card: RAZE asked', 400, (game) => {
    const w = game.world;
    const b = w.map.building[tileIndex(5, 4)];
    if (!b) return;
    viewOf(w).selected = tileIndex(5, 4);
    playUi.card(w).open(b);
    playUi.card(w).sheet.onButton('raze');
  });

  g.animate((dt) => {
    for (const v of views) {
      // Each canvas has its own size, and the play UI's layout follows the last draw.
      playUi.update(v.game.world, dt);
      v.game.render(v.r, 0);
    }
  });
});

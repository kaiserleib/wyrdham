import { SHIRES } from '../../src/content/shires';
import '../../src/art';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { INK, MEADOW } from '../../src/gfx/palette';
import type { ReignResult, SaveData } from '../../src/meta';
import type { ResultsData } from '../../src/scenes/flow';
import { HeirloomsScene } from '../../src/scenes/HeirloomsScene';
import { PauseOverlay } from '../../src/scenes/PauseOverlay';
import { RecordsScene } from '../../src/scenes/RecordsScene';
import { ResultsOverlay } from '../../src/scenes/ResultsOverlay';
import { SettingsOverlay } from '../../src/scenes/SettingsOverlay';
import { ShireScene } from '../../src/scenes/ShireScene';
import { TitleScene } from '../../src/scenes/TitleScene';
import type { EndCause, ShireId } from '../../src/sim/types';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

function reign(
  shire: ShireId,
  cause: EndCause,
  renown: number,
  met: boolean[],
  result: Partial<ReignResult>,
): ResultsData {
  const texts = ['30 folk', '150 silver in the hoard', '2 heroes'];
  const goals = met.map((m, i) => ({ text: texts[i] ?? 'A goal', met: m }));
  return {
    launch: { shire },
    summary: {
      shire,
      shireName: SHIRES[shire].name,
      victory: cause === 'yule',
      cause,
      renown,
      goals,
      goalsMet: goals.filter((g) => g.met).length,
      goldRenown: 1050,
      terrorSlain: false,
      folk: 30,
      lairsCleared: 0,
      parts: [],
    },
    result: {
      torc: 0,
      renown,
      bestRenown: Math.max(renown, 900),
      prevTorc: 1,
      newBest: false,
      torcPoints: 4,
      newHeirlooms: [],
      unlockedShire: null,
      unlockedDepth: null,
      ...result,
    },
  };
}

function results(data: ResultsData): ResultsOverlay {
  const s = new ResultsOverlay();
  s.enter(data);
  return s;
}

function entered<T extends Scene>(s: T): T {
  s.enter();
  return s;
}

/** Enough heroes to show the records' paging. */
function crowded(): SaveData {
  const s = debugSave('all');
  const five = s.progress.records;
  s.progress.records = Array.from({ length: 19 }, (_, i) => {
    const r = five[i % five.length]!;
    return { ...r, kills: r.kills - Math.floor(i / five.length) * 3 };
  });
  return s;
}

// The menu screens, drawn by the real scenes (display only: nothing here takes input).
registerGallerySection('Menus', (root, g) => {
  const all = debugSave('all');
  const fresh = debugSave('fresh');
  const screens: [string, Scene][] = [
    ['Title (save=all)', new TitleScene(all)],
    ['Shires (save=all)', entered(new ShireScene(all))],
    ['Heirlooms (save=all)', entered(new HeirloomsScene(all))],
    ['Records (save=all)', entered(new RecordsScene(all))],
    ['Title (save=fresh)', new TitleScene(fresh)],
    ['Shires (save=fresh)', entered(new ShireScene(fresh))],
    ['Heirlooms (save=fresh)', entered(new HeirloomsScene(fresh))],
    ['Records (save=fresh)', entered(new RecordsScene(fresh))],
    ['Records, three pages', entered(new RecordsScene(crowded()))],
    ['Pause', new PauseOverlay()],
    ['Settings', new SettingsOverlay()],
    [
      'Judgement: hall burned',
      results(reign('saltmere', 'hallBurned', 310, [false, true, false], {})),
    ],
    [
      'Judgement: folk gone',
      results(reign('saltmere', 'abandoned', 40, [false, false, false], {})),
    ],
    [
      'Judgement: bronze, opens a shire',
      results(
        reign('saltmere', 'yule', 640, [true, false, true], {
          torc: 1,
          prevTorc: 0,
          newBest: true,
          bestRenown: 640,
          unlockedShire: 'ettinmoor',
        }),
      ),
    ],
    [
      'Judgement: silver, nothing new',
      results(reign('saltmere', 'yule', 880, [true, true, true], { torc: 2, prevTorc: 2 })),
    ],
    [
      'Judgement: gold, two heirlooms and a shire',
      results(
        reign('saltmere', 'yule', 1310, [true, true, true], {
          torc: 3,
          prevTorc: 0,
          newBest: true,
          bestRenown: 1310,
          newHeirlooms: ['seedcorn', 'oldsword'],
          unlockedShire: 'ettinmoor',
        }),
      ),
    ],
  ];
  const grid = el('div', { class: 'grid' });
  const views = screens.map(([name, scene]) => {
    const c = pixelCanvas(240, 400, Math.min(g.zoom, 2), INK);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    return { scene, c, r: new CanvasRenderer(c.ctx) };
  });
  root.append(grid);
  g.animate((dt) => {
    for (const v of views) {
      v.scene.update(Math.min(dt, 0.05));
      // Overlays dim whatever is under them: meadow stands in for the town.
      v.c.ctx.fillStyle = MEADOW.base;
      v.c.ctx.fillRect(0, 0, 240, 400);
      v.scene.render(v.r, 1);
    }
  });
});

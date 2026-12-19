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
import { WyrdScene } from '../../src/scenes/WyrdScene';
import type { EndCause, RealmId } from '../../src/sim/types';
import { createDefaultSave } from '../../src/meta';
import { debugSave } from '../../src/ui';
import { generateWyrdmark } from '../../src/wyrd';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

/** Renown terms as `summary().parts` gives them: every one the rules count, or a few. */
const PARTS_ALL = [
  { label: 'Folk', amount: 120 },
  { label: 'Crofts', amount: 90 },
  { label: 'Longhouses', amount: 160 },
  { label: 'Hoard', amount: 85 },
  { label: 'Charter', amount: 300 },
  { label: 'Terror slain', amount: 200 },
  { label: 'Heroes', amount: 80 },
  { label: 'Lairs cleared', amount: 100 },
  { label: 'Favor', amount: 129 },
  { label: 'Rune stones', amount: 40 },
  { label: 'Oaths', amount: 215 },
  { label: 'Errands', amount: 165 },
];
const PARTS_FEW = [
  { label: 'Folk', amount: 96 },
  { label: 'Hoard', amount: 42 },
  { label: 'Charter', amount: 100 },
  { label: 'Oaths', amount: -45 },
  { label: 'Errands', amount: 117 },
];

function reign(
  shire: RealmId,
  cause: EndCause,
  renown: number,
  met: boolean[],
  result: Partial<ReignResult>,
  parts: { label: string; amount: number }[] = PARTS_FEW,
  wyrd?: { seed: number; depth: number },
): ResultsData {
  const def = wyrd ? generateWyrdmark(wyrd.seed, wyrd.depth) : null;
  const texts = def
    ? def.charter.map((g) => g.text)
    : ['30 folk', '150 silver in the hoard', '2 heroes'];
  const goals = met.map((m, i) => ({ text: texts[i] ?? 'A goal', met: m }));
  return {
    launch: { shire, wyrdSeed: wyrd?.seed, depth: wyrd?.depth },
    summary: {
      shire,
      shireName: def ? def.name : shire === 'wyrdmark' ? 'Wyrdmark' : SHIRES[shire].name,
      victory: cause === 'yule',
      cause,
      renown,
      goals,
      goalsMet: goals.filter((g) => g.met).length,
      goldRenown: 1050,
      terrorSlain: false,
      folk: 30,
      lairsCleared: 0,
      parts,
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

/** A reeve part-way up: two shires on the second page, a loadout with a slot to spare. */
function midway(): SaveData {
  const s = createDefaultSave();
  const torcs = [3, 3, 2, 2, 2, 1, 1];
  torcs.forEach((t, i) => {
    const id = Object.keys(s.progress.shires)[i] as keyof typeof s.progress.shires;
    s.progress.shires[id] = { torc: t as 1 | 2 | 3, renown: 700 + i * 60, reigns: 3 };
  });
  s.progress.heirloomsTaken = ['seedcorn', 'writ'];
  return s;
}

// The menu screens, drawn by the real scenes (display only: nothing here takes input).
registerGallerySection('Menus', (root, g) => {
  const all = debugSave('all');
  const fresh = debugSave('fresh');
  const mid = midway();
  // Kingsburh just won: the Wyrdmark is open and no land has been ruled.
  const midwayWyrd = midway();
  midwayWyrd.progress.shires.kingsburh = { torc: 1, renown: 900, reigns: 1 };
  const screens: [string, Scene][] = [
    ['Title (save=all)', new TitleScene(all)],
    ['Shires II (save=all)', entered(new ShireScene(all))],
    ['Shires I (save=all)', entered(new ShireScene(all, 0))],
    ['Wyrdmark (save=all)', entered(new WyrdScene(all))],
    [
      'Wyrdmark: first visit, seed 000042',
      entered(new WyrdScene(midwayWyrd, { seed: 42, depth: 1 })),
    ],
    ['Heirlooms (save=all): the loadout full', entered(new HeirloomsScene(all))],
    ['Title (midway)', new TitleScene(mid)],
    ['Shires II (midway): Wyrdmark locked', entered(new ShireScene(mid))],
    ['Heirlooms (midway): a slot to spare', entered(new HeirloomsScene(mid))],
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
    [
      'Judgement: every renown term, three unlocks',
      results(
        reign(
          'kingsburh',
          'yule',
          1684,
          [true, true, true],
          {
            torc: 3,
            prevTorc: 0,
            newBest: true,
            bestRenown: 1684,
            newHeirlooms: ['harp', 'crown'],
          },
          PARTS_ALL,
        ),
      ),
    ],
    [
      'Judgement: Wyrdmark, silver opens Wyrd 4',
      results(
        reign(
          'wyrdmark',
          'yule',
          1930,
          [true, true, false],
          { torc: 2, prevTorc: 0, newBest: true, bestRenown: 1930, unlockedDepth: 4 },
          PARTS_ALL.slice(0, 11),
          { seed: 4217, depth: 3 },
        ),
      ),
    ],
    [
      'Judgement: Wyrdmark, the hall burned',
      results(
        reign(
          'wyrdmark',
          'hallBurned',
          410,
          [true, false, false],
          { bestRenown: 1380 },
          PARTS_FEW,
          { seed: 271828, depth: 4 },
        ),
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

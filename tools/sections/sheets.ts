import '../../src/art';
import { HEROES } from '../../src/content/heroes';
import { HINT_IDS, HINTS } from '../../src/content/lines';
import { PETITIONS } from '../../src/content/moot';
import { SHIRES } from '../../src/content/shires';
import { spawnFoe } from '../../src/game/foes';
import { createGame, type Game } from '../../src/game/game';
import { MODULES } from '../../src/game/modules';
import { playUi } from '../../src/game/playui';
import { startRun } from '../../src/game/rules';
import { HINT_PREFIX, pushLine, sheetsOf, stripOf, tickStrip } from '../../src/game/sheets';
import { viewOf } from '../../src/game/view';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { inputModule } from '../../src/input';
import { useMemorySave } from '../../src/meta';
import { tileCx, tileCy, tileIndex } from '../../src/sim/grid';
import { WORLD_W, type Hero, type HeroKind, type ShireId } from '../../src/sim/types';
import { placeBuilding, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;

function town(seed: string, shire: ShireId = 'meadowham'): Game {
  const game = createGame({ seed, shire, modules: MODULES.filter((m) => m !== inputModule) });
  const w = game.world;
  // A few seconds in, so no charter opens over the sample.
  startRun(w, 3);
  placeBuilding(w, 'cot', 1, 6);
  placeBuilding(w, 'cot', 1, 7);
  placeBuilding(w, 'farm', 5, 4);
  game.step(DT);
  return game;
}

function hero(
  w: World,
  kind: HeroKind,
  level: 1 | 2 | 3,
  name: string,
  x: number,
  y: number,
): Hero {
  const h = w.heroes.spawn();
  if (!h) throw new Error('hero pool full');
  const def = HEROES[kind];
  Object.assign(h, {
    id: w.nextId(),
    kind,
    name,
    level,
    xp: 0,
    kills: level * 3 - 2,
    x,
    y,
    prevX: x,
    prevY: y,
    vx: 0,
    vy: 0,
    r: def.r,
    hp: def.hp,
    maxHp: def.hp,
    state: 'idle',
    stateT: 0,
    targetFoe: 0,
    targetLair: 0,
    homeTile: tileIndex(1, 6),
    attackT: 0,
    flashT: 0,
    facing: 1,
    lifeT: 0,
    t: 0,
  } satisfies Partial<Hero>);
  return h;
}

const petition = (id: string) => PETITIONS.find((p) => p.id === id)!;

const STRIP_LINES = [
  ['Winter, year 2. Bar the door.', 'plain'],
  ['Wolves at the forest edge!', 'bad'],
  ['Hild slew a wolf.', 'good'],
  ['Tithe: 14 silver.', 'good'],
  ['Promise broken. The monks pray at you.', 'bad'],
  ['Eadgyth learned something. Level 2.', 'good'],
] as const;

// Every sheet of the sheets ticket with sample data, and the chronicle strip cycling
// through lines of each tone and one of old Wuffa's hints.
registerGallerySection('Sheets', (root, g) => {
  useMemorySave();
  const zoom = Math.min(g.zoom, 2);
  const views: { game: Game; r: CanvasRenderer; strip?: boolean }[] = [];
  const add = (title: string, setup: (game: Game) => void, shire?: ShireId): Game => {
    const game = town(`sheets-${title}`, shire);
    const { canvas, ctx } = pixelCanvas(WORLD_W, 400, zoom);
    const r = new CanvasRenderer(ctx);
    game.render(r, 0);
    setup(game);
    views.push({ game, r });
    root.append(el('div', { class: 'card' }, canvas, el('div', { text: title })));
    return game;
  };
  const sheets = (w: World) => sheetsOf(w)!;

  add('dooms: one cooling, one too dear', ({ world: w }) => {
    w.town.food = 80;
    w.town.silver = 10;
    w.moot.cooldown.tithe = 2;
    playUi.onKey(w, 'KeyD');
  });
  add('charter: wants not yet on offer are greyed', ({ world: w }) => {
    w.town.favor.thegns = 50;
    playUi.onKey(w, 'KeyC');
  });
  add('charter, as the reign opens', ({ world: w }) => {
    sheets(w).charter.refresh(true);
    playUi.openSheet(w, sheets(w).charter.sheet);
  });
  add(
    'charter, a busy fourth year',
    ({ world: w }) => {
      w.cal.year = 4;
      w.town.silver = 180;
      w.town.folk = 31;
      w.charterMet[0] = true;
      // Every tier at once: devoted, boon and bane (the ceorls' bar would be woad in between).
      w.town.favor.ceorls = 94;
      w.town.favor.monks = 82;
      w.town.favor.thegns = 18;
      w.shire = { ...w.shire, errands: [{ text: 'Raise a minster by the landing', need: {} }] };
      w.errand.index = 0;
      placeBuilding(w, 'alehouse', 2, 6).staff = 1;
      placeBuilding(w, 'minster', 2, 7).staff = 1;
      w.town.mood = 48;
      w.town.moodTarget = 61;
      w.town.cold = true;
      w.town.fear = 6;
      w.town.mods.push({ id: 'doom_feast', amount: 15, seasonsLeft: 2 });
      w.town.mods.push({ id: 'promise_broken', amount: -8, seasonsLeft: 3 });
      for (const [id, left] of [
        ['monks_minster', 3],
        ['thegns_hoard', 2],
        ['ceorls_crofts', 4],
      ] as const) {
        const p = petition(id);
        const sworn = p.options[0].promise!;
        w.moot.promises.push({
          petitionId: id,
          faction: p.faction,
          need: sworn.need,
          seasonsLeft: left,
          kept: sworn.kept,
          broken: sworn.broken,
        });
      }
      playUi.onKey(w, 'KeyC');
    },
    'saltmere',
  );
  add('petition: an oath', ({ world: w }) => {
    w.events.emit('petitionRaised', { id: 'ceorls_crofts', faction: 'ceorls' });
  });
  add('petition: a dilemma, four lines', ({ world: w }) => {
    w.events.emit('petitionRaised', { id: 'ceorls_fleece', faction: 'ceorls' });
  });
  add('petition: a trade', ({ world: w }) => {
    w.events.emit('petitionRaised', { id: 'monks_brawl', faction: 'monks' });
  });
  add('oaths: the spring moot', ({ world: w }) => {
    w.moot.oathOffer = [
      {
        id: 'ceorls_crofts',
        faction: 'ceorls',
        need: { houses: { level: 2, count: 12 } },
        seasons: 4,
        renown: 115,
      },
      { id: 'thegns_hero', faction: 'thegns', need: { heroLevel: 3 }, seasons: 6, renown: 140 },
      { id: 'monks_silver', faction: 'monks', need: { silver: 215 }, seasons: 4, renown: 105 },
    ];
    w.events.emit('oathsOffered', { count: 3 });
  });
  add('oaths: two offers, the last Yule near', ({ world: w }) => {
    w.moot.oathOffer = [
      { id: 'thegns_kills', faction: 'thegns', need: { kills: 30 }, seasons: 99, renown: 160 },
      {
        id: 'monks_minster',
        faction: 'monks',
        need: { building: { kind: 'minster', count: 1 } },
        seasons: 3,
        renown: 100,
      },
    ];
    w.events.emit('oathsOffered', { count: 2 });
  });
  add('errand: a new building and a reward', ({ world: w }) => {
    const set = sheetsOf(w);
    const e = SHIRES.meadowham.errands?.[5];
    if (!set || !e) return;
    set.errand.show(e);
    playUi.openSheet(w, set.errand.sheet);
  });
  add('errand: the calendar held', ({ world: w }) => {
    const set = sheetsOf(w);
    const e = SHIRES.meadowham.errands?.find((x) => x.hold);
    if (!set || !e) return;
    set.errand.show(e);
    playUi.openSheet(w, set.errand.sheet);
  });
  add('bounty card: the den, silver on it', ({ world: w }) => {
    const den = w.lairs[0]!;
    den.hp = den.maxHp * 0.6;
    w.town.silver = 55;
    w.bounties.push({ target: 'lair', targetId: den.id, silver: 20 });
    hero(w, 'hunter', 1, 'Eadgyth', 60, 200);
    viewOf(w).selected = tileIndex(den.tx, den.ty);
    sheets(w).bounty.showLair(den);
    playUi.openSheet(w, sheets(w).bounty.sheet);
  });
  add('bounty card: a wolf, no silver, no hero', ({ world: w }) => {
    w.town.silver = 5;
    const f = spawnFoe(w, 'wolf', tileCx(6), tileCy(8), 0)!;
    f.hp = 5;
    viewOf(w).selected = tileIndex(6, 8);
    sheets(w).bounty.showFoe(f);
    playUi.openSheet(w, sheets(w).bounty.sheet);
  });
  add('bounty card: a cleared den', ({ world: w }) => {
    const den = w.lairs[0]!;
    den.hp = 0;
    den.cleared = true;
    viewOf(w).selected = tileIndex(den.tx, den.ty);
    sheets(w).bounty.showLair(den);
    playUi.openSheet(w, sheets(w).bounty.sheet);
  });
  add('hero card', ({ world: w }) => {
    const h = hero(w, 'huscarl', 3, 'Wulfgar the Bold', tileCx(2), tileCy(8));
    h.hp = 41;
    h.maxHp = 96;
    h.state = 'rest';
    viewOf(w).selected = tileIndex(2, 8);
    sheets(w).hero.show(h);
    playUi.openSheet(w, sheets(w).hero.sheet);
  });
  const cycling = add('chronicle strip, cycling', () => {});
  const counsel = add('chronicle strip: counsel', ({ world: w }) => {
    const strip = stripOf(w)!;
    strip.cur = null;
    pushLine(strip, HINT_PREFIX + HINTS.hint_winter, 'plain', true);
  });
  let next = 0;
  let wait = 0;
  let hint = 0;

  g.animate((dt) => {
    wait -= dt;
    if (wait <= 0) {
      wait = 2.5;
      const [text, tone] = STRIP_LINES[next++ % STRIP_LINES.length]!;
      cycling.world.events.emit('chronicle', { text, tone });
    }
    // Wuffa repeats himself here, one hint after another.
    const strip = stripOf(counsel.world)!;
    if (!strip.cur) {
      pushLine(strip, HINT_PREFIX + HINTS[HINT_IDS[hint++ % HINT_IDS.length]!], 'plain', true);
    }
    tickStrip(stripOf(cycling.world)!, dt);
    tickStrip(stripOf(counsel.world)!, dt);
    for (const v of views) {
      playUi.update(v.game.world, dt);
      v.game.render(v.r, 0);
    }
  });
});

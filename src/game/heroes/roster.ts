// Who is in the burh: arrivals at lodges and hides, levels and bynames, and the fyrd.
import { HEROES, HERO_RULES, MAX_HEROES } from '../../content/heroes';
import { fill, HERO_LINES, variant } from '../../content/lines';
import { DOOM_RULES } from '../../content/moot';
import { BYNAMES, HERO_NAMES } from '../../content/names';
import { findHero } from '../../sim/combat';
import { tileCx, tileCy, tileIndex, tileTx, tileTy } from '../../sim/grid';
import { countHeroes } from '../../sim/queries';
import { MAP_Y, TILE, type Building, type Hero, type HeroKind } from '../../sim/types';
import type { World } from '../../sim/world';
import { levelMul, shortName, stateOf } from './state';

const SUFFIXES = ['II', 'III', 'IV', 'V', 'VI'] as const;
/** Lodge and hide heroes leave room in the pool for a full fyrd. */
const MAX_HOUSED = MAX_HEROES - DOOM_RULES.fyrdMax;

/** Where a hero stands at its door: feet near the plot's bottom edge, spread a little by id. */
export function homeX(h: Hero): number {
  return tileCx(tileTx(h.homeTile)) + ((h.id * 37) % 9) - 4;
}

export function homeY(h: Hero): number {
  return tileCy(tileTy(h.homeTile)) + 10;
}

export function hallOf(w: World): Building | null {
  const first = w.buildings[0];
  if (first && first.kind === 'hall') return first;
  for (let i = 1; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'hall') return b;
  }
  return null;
}

/** In front of the hall's doors, spread by id. */
export function hallX(hall: Building, h: Hero): number {
  return tileCx(hall.tx) + TILE / 2 + ((h.id * 37) % 15) - 7;
}

export function hallY(hall: Building, h: Hero): number {
  return MAP_Y + (hall.ty + 2) * TILE + 2 + ((h.id * 11) % 5);
}

function reset(w: World, h: Hero, kind: HeroKind, name: string, homeTile: number): void {
  const def = HEROES[kind];
  h.id = w.nextId();
  h.kind = kind;
  h.name = name;
  h.level = 1;
  h.xp = 0;
  h.kills = 0;
  h.hp = def.hp;
  h.maxHp = def.hp;
  h.state = 'idle';
  h.stateT = 0;
  h.targetFoe = 0;
  h.targetLair = 0;
  h.homeTile = homeTile;
  h.attackT = 0;
  h.flashT = 0;
  h.facing = 1;
  h.lifeT = 0;
  h.t = 0;
  h.vx = 0;
  h.vy = 0;
  h.r = def.r;
}

function place(h: Hero, x: number, y: number): void {
  h.x = x;
  h.y = y;
  h.prevX = x;
  h.prevY = y;
}

function pickName(w: World, kind: 'huscarl' | 'hunter'): string {
  const st = stateOf(w);
  const all = HERO_NAMES[kind];
  const free = all.filter((n) => !st.usedNames.has(n));
  let name: string = w.rng.pick(free.length > 0 ? free : all);
  if (free.length === 0) {
    const base = name;
    for (const s of SUFFIXES) {
      name = `${base} ${s}`;
      if (!st.usedNames.has(name)) break;
    }
  }
  st.usedNames.add(name);
  return name;
}

function spawnHoused(w: World, b: Building): boolean {
  const h = w.heroes.spawn();
  if (!h) return false;
  const st = stateOf(w);
  const kind = b.kind === 'lodge' ? 'huscarl' : 'hunter';
  reset(w, h, kind, pickName(w, kind), tileIndex(b.tx, b.ty));
  if (w.perks.oldsword && !st.firstCame) {
    h.level = 2;
    h.xp = HERO_RULES.levelXp[0];
    h.maxHp = HEROES[kind].hp * levelMul(2);
    h.hp = h.maxHp;
  }
  st.firstCame = true;
  place(h, homeX(h), homeY(h));
  b.heroId = h.id;
  b.heroT = 0;
  w.events.emit('heroArrived', { id: h.id, kind, name: h.name });
  w.events.emit('chronicle', {
    text: fill(variant(HERO_LINES.arrived, h.id), { name: h.name }),
    tone: 'good',
  });
  return true;
}

/** Counts each empty lodge and hide down and brings its hero. */
export function updateArrivals(w: World, dt: number): void {
  const st = stateOf(w);
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if ((b.kind !== 'lodge' && b.kind !== 'hide') || b.buildT > 0 || b.heroId !== 0) continue;
    if (!st.armed.has(b.id)) {
      st.armed.add(b.id);
      b.heroT = HERO_RULES.arriveSeconds;
    }
    b.heroT = Math.max(0, b.heroT - dt);
    // With the burh full of heroes (or the pool, mid-fyrd) the newcomer waits at 0.
    if (b.heroT <= 0 && countHeroes(w) < MAX_HOUSED) spawnHoused(w, b);
  }
}

/** A hero died: its lodge or hide starts waiting for the next. */
export function onHeroDied(w: World, id: number): void {
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.heroId !== id) continue;
    b.heroId = 0;
    b.heroT = HERO_RULES.replaceSeconds;
    stateOf(w).armed.add(b.id);
  }
}

function pickByname(w: World): string {
  const st = stateOf(w);
  const free = BYNAMES.filter((b) => !st.usedBynames.has(b));
  const byname = w.rng.pick(free.length > 0 ? free : BYNAMES);
  st.usedBynames.add(byname);
  return byname;
}

/** Credits a kill to hero `id` and raises its level when the xp is there. The fyrd keep no tally. */
export function onKill(w: World, id: number, xp: number): void {
  const h = findHero(w, id);
  if (!h || h.kind === 'fyrd') return;
  h.xp += xp;
  h.kills++;
  const st = stateOf(w);
  for (let i = 0; i < st.records.length; i++) {
    const rec = st.records[i];
    if (rec && rec.id === h.id) rec.kills = h.kills;
  }
  while (h.level < 3 && h.xp >= (HERO_RULES.levelXp[h.level - 1] as number)) {
    const short = shortName(h);
    h.level = (h.level + 1) as 2 | 3;
    h.maxHp = HEROES[h.kind].hp * levelMul(h.level);
    h.hp = h.maxHp;
    let text = fill(variant(HERO_LINES.leveled, h.id + h.level), { name: short, level: h.level });
    if (h.level === 3) {
      const byname = pickByname(w);
      h.name = `${short} ${byname}`;
      text = fill(variant(HERO_LINES.named, h.id), { name: short, byname });
      st.records.push({ id: h.id, name: h.name, kind: h.kind, kills: h.kills, year: w.cal.year });
    }
    w.events.emit('heroLeveled', { id: h.id, kind: h.kind, name: h.name, level: h.level });
    w.events.emit('sfx', { id: 'level_up', x: h.x });
    w.events.emit('chronicle', { text, tone: 'good' });
  }
}

/** The fyrd doom: militia muster in front of the hall for `fyrdSeconds`. */
export function callFyrd(w: World): void {
  const hall = hallOf(w);
  if (!hall) return;
  const n = Math.min(DOOM_RULES.fyrdMax, Math.floor(w.town.folk / DOOM_RULES.fyrdPerFolk));
  const home = tileIndex(hall.tx, hall.ty);
  for (let i = 0; i < n; i++) {
    const h = w.heroes.spawn();
    if (!h) return;
    reset(w, h, 'fyrd', HEROES.fyrd.name, home);
    h.lifeT = DOOM_RULES.fyrdSeconds;
    // Two ranks across the doors.
    place(
      h,
      tileCx(hall.tx) + TILE / 2 + (i - (n - 1) / 2) * 6,
      MAP_Y + (hall.ty + 2) * TILE + 2 + (i % 2) * 5,
    );
  }
}

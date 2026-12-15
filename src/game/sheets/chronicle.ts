// The chronicle: turns what happens in the reign into one-line `chronicle` events, in
// the words of content/lines.ts. The alms, promises, hero arrivals / levels / pay and
// charter goals are told by the modules that own them (tickets/WAVE3-NOTES.md); this
// tells the rest. Presentation only: the wording comes from its own rng, never the sim's.
import { FOES } from '../../content/foes';
import {
  DOOM_LINES,
  fill,
  FOE_DEED_LINES,
  FOE_GONE_LINES,
  FOE_WORDS,
  FOLK_LEFT_LINES,
  HERO_LINES,
  HOUSE_LINES,
  LAIR_LINES,
  SEASON_LINES,
  TERROR_LINES,
  THREAT_LINES,
  TITHE_LINES,
  WATCH_NAME,
  type Lines,
} from '../../content/lines';
import { BYNAMES } from '../../content/names';
import { createRng, type Rng } from '../../engine/rng';
import { findHero } from '../../sim/combat';
import type { EntityId, FoeKind } from '../../sim/types';
import type { World } from '../../sim/world';
import type { Tone } from './strip';

type Ordinary = 'wolf' | 'wight' | 'raider' | 'ettin';
const ORDINARY: readonly Ordinary[] = ['wolf', 'wight', 'raider', 'ettin'];

/** Foes of one kind appearing within this many seconds of each other are one party. */
export const PARTY_GAP = 4;
/** The same sort of news is not repeated within these many seconds of the reign's clock. */
export const REPEAT = {
  struck: 8,
  gone: 6,
  slew: 3,
  house: 4,
  folkLeft: 8,
} as const;

/** What the fyrd's nameless militia are called in a line. */
export const FYRD_NAME = 'A fyrdman';

export interface Chronicler {
  rng: Rng;
  /** Per ordinary kind: when one last appeared, and whether its party still wants a line. */
  lastSpawn: Record<Ordinary, number>;
  due: Record<Ordinary, boolean>;
  /** The terror is here: ordinary comings and goings are no longer news. */
  terror: boolean;
  /** News key → the reign's clock when it was last told. */
  told: Map<string, number>;
}

function isOrdinary(kind: FoeKind): kind is Ordinary {
  return (ORDINARY as readonly string[]).includes(kind);
}

/** A hero's name without the byname level 3 gave it. */
export function plainName(name: string): string {
  for (const b of BYNAMES) {
    if (name.endsWith(' ' + b)) return name.slice(0, -b.length - 1);
  }
  return name;
}

function say(w: World, text: string, tone: Tone): void {
  w.events.emit('chronicle', { text, tone });
}

function pick(c: Chronicler, lines: Lines): string {
  return lines[c.rng.int(0, lines.length - 1)] as string;
}

/** True (and remembered) unless `key` was told less than `gap` seconds ago. */
function fresh(w: World, c: Chronicler, key: string, gap: number): boolean {
  const last = c.told.get(key);
  if (last !== undefined && w.run.time - last < gap) return false;
  c.told.set(key, w.run.time);
  return true;
}

/** Who did a deed: the hero's short name, a fyrdman, or the watch for a tower. */
function doer(w: World, id: EntityId): string {
  const h = findHero(w, id);
  if (!h) return WATCH_NAME;
  return h.kind === 'fyrd' ? FYRD_NAME : plainName(h.name);
}

/** Subscribes to the reign. Call once per world. */
export function createChronicler(w: World): Chronicler {
  const c: Chronicler = {
    rng: createRng(w.run.seed + '#chronicle'),
    lastSpawn: { wolf: -99, wight: -99, raider: -99, ettin: -99 },
    due: { wolf: false, wight: false, raider: false, ettin: false },
    terror: false,
    told: new Map(),
  };
  const ev = w.events;

  ev.on('seasonChanged', (e) => {
    say(w, fill(pick(c, SEASON_LINES[e.season]), { year: e.year }), 'plain');
  });

  // Threats: one line per party. The line waits for `flushChronicle` at the end of the
  // tick, so a pack that arrives with its terror is not also announced as plain wolves.
  ev.on('foeSpawned', (e) => {
    if (!isOrdinary(e.kind)) return;
    if (w.run.time - c.lastSpawn[e.kind] >= PARTY_GAP) c.due[e.kind] = true;
    c.lastSpawn[e.kind] = w.run.time;
  });
  ev.on('terrorArrived', (e) => {
    c.terror = true;
    const lines = TERROR_LINES[e.kind as keyof typeof TERROR_LINES];
    if (lines) say(w, lines.arrived, 'bad');
  });
  ev.on('terrorSlain', (e) => {
    const lines = TERROR_LINES[e.kind as keyof typeof TERROR_LINES];
    if (lines) say(w, fill(lines.slain, { name: doer(w, e.byHero) }), 'good');
  });

  ev.on('foeStruck', (e) => {
    if (!fresh(w, c, 'struck_' + e.what, REPEAT.struck)) return;
    say(w, pick(c, FOE_DEED_LINES[e.what]), 'bad');
  });
  ev.on('foeFled', (e) => {
    if (c.terror || !isOrdinary(e.kind)) return;
    if (!fresh(w, c, 'gone_' + e.kind, REPEAT.gone)) return;
    say(w, pick(c, FOE_GONE_LINES[e.kind]), 'plain');
  });
  ev.on('foeDied', (e) => {
    // A terror's death has its own line (`terrorSlain`).
    if (FOES[e.kind].terror) return;
    if (!fresh(w, c, 'slew_' + e.byHero, REPEAT.slew)) return;
    const name = doer(w, e.byHero);
    say(w, fill(pick(c, HERO_LINES.slew), { name, foe: FOE_WORDS[e.kind] }), 'good');
  });
  ev.on('heroDied', (e) => {
    const name = e.kind === 'fyrd' ? FYRD_NAME : plainName(e.name);
    say(w, fill(pick(c, HERO_LINES.died), { name }), 'bad');
  });
  ev.on('lairCleared', (e) => {
    say(w, fill(pick(c, LAIR_LINES[e.kind]), { name: doer(w, e.byHero) }), 'good');
  });

  ev.on('houseChanged', (e) => {
    const up = e.to > e.from;
    const table: Readonly<Record<number, Lines>> = up ? HOUSE_LINES.up : HOUSE_LINES.down;
    const lines = table[e.to];
    if (!lines || !fresh(w, c, (up ? 'up_' : 'down_') + e.to, REPEAT.house)) return;
    say(w, pick(c, lines), up ? 'good' : 'bad');
  });
  ev.on('tithePaid', (e) => {
    say(w, fill(pick(c, TITHE_LINES), { silver: e.silver }), 'good');
  });
  ev.on('folkLeft', (e) => {
    if (!fresh(w, c, 'left_' + e.cause, REPEAT.folkLeft)) return;
    say(w, pick(c, FOLK_LEFT_LINES[e.cause]), 'bad');
  });
  ev.on('doomProclaimed', (e) => {
    say(w, pick(c, DOOM_LINES[e.id]), 'plain');
  });
  return c;
}

/** End of a tick: announces the parties that appeared during it. */
export function flushChronicle(w: World, c: Chronicler): void {
  for (let i = 0; i < ORDINARY.length; i++) {
    const kind = ORDINARY[i] as Ordinary;
    if (!c.due[kind]) continue;
    c.due[kind] = false;
    if (c.terror || w.terror.arrived) continue;
    say(w, pick(c, THREAT_LINES[kind]), 'bad');
  }
}

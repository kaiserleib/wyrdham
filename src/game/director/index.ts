// The director: sends the shire's ordinary troubles on its schedule (content/shires.ts →
// `threats`). Rules: docs/design.md → "Foes" → the director.
import { SEASON_SECONDS } from '../../content/economy';
import { LAIRS } from '../../content/foes';
import type { ThreatRule } from '../../content/shires';
import { tileCx, tileCy, tileIndex, tileTx, tileTy } from '../../sim/grid';
import { LAIR_KINDS, MAP_COLS, MAP_ROWS, type Lair, type LairKind } from '../../sim/types';
import type { System, World } from '../../sim/world';
import { joinParty, newParty, spawnFoe } from '../foes';
import type { GameModule } from '../module';

interface DirectorState {
  /** Per rule: the season (counted from the reign's first) its count belongs to. */
  season: number[];
  /** Per rule: parties already sent, or passed over, this season. */
  sent: number[];
  /** Per rule: index in `w.lairs` of the lair its last party came from (-1: none yet). */
  from: number[];
}

const states = new WeakMap<World, DirectorState>();

function stateOf(w: World): DirectorState {
  let st = states.get(w);
  if (!st) {
    const n = w.shire.threats.length;
    st = {
      season: new Array<number>(n).fill(-1),
      sent: new Array<number>(n).fill(0),
      from: new Array<number>(n).fill(-1),
    };
    states.set(w, st);
  }
  return st;
}

/** How many of a rule's kind come at once in `year`. */
export function partySize(rule: ThreatRule, year: number): number {
  return Math.min(rule.max, Math.floor(rule.party + rule.perYear * (year - rule.fromYear)));
}

/** Where each of a party stands around its spawn point, px. */
const SPREAD: readonly (readonly [number, number])[] = [
  [0, 0],
  [-5, 3],
  [5, 3],
  [-3, -4],
  [4, -4],
  [0, 6],
  [-7, -1],
  [7, -1],
];

function lairKindOf(kind: ThreatRule['kind']): LairKind | null {
  for (const k of LAIR_KINDS) if (LAIRS[k].spawns === kind) return k;
  return null;
}

function isEdge(i: number): boolean {
  const tx = tileTx(i);
  const ty = tileTy(i);
  return tx === 0 || ty === 0 || tx === MAP_COLS - 1 || ty === MAP_ROWS - 1;
}

/** A random plot on the map's edge, forest if `forest` and there is any. */
function edgePlot(w: World, forest: boolean): number {
  let n = 0;
  for (let i = 0; i < w.map.terrain.length; i++) {
    if (isEdge(i) && (!forest || w.map.terrain[i] === 'forest')) n++;
  }
  if (n === 0) return forest ? edgePlot(w, false) : tileIndex(0, 0);
  let k = w.rng.int(0, n - 1);
  for (let i = 0; i < w.map.terrain.length; i++) {
    if (isEdge(i) && (!forest || w.map.terrain[i] === 'forest') && k-- === 0) return i;
  }
  return tileIndex(0, 0);
}

function sendParty(w: World, rule: ThreatRule, st: DirectorState, ri: number): void {
  const size = partySize(rule, w.cal.year);
  let x: number;
  let y: number;
  let lairId = 0;
  let party = 0;
  if (rule.kind === 'raider') {
    if (w.map.landings.length === 0) return;
    const landing = w.rng.pick(w.map.landings);
    x = tileCx(tileTx(landing));
    y = tileCy(tileTy(landing));
    party = newParty(w);
  } else {
    const lairKind = lairKindOf(rule.kind);
    let lair: Lair | null = null;
    let onMap = false;
    // The next uncleared lair of its kind after the one the last party came from, so two
    // dens send their packs turn about. With one lair that is always the same one.
    const n = w.lairs.length;
    const last = st.from[ri] as number;
    for (let k = 1; k <= n; k++) {
      const i = (last + k + n) % n;
      const l = w.lairs[i] as Lair;
      if (l.kind !== lairKind) continue;
      onMap = true;
      if (l.cleared || lair) continue;
      lair = l;
      st.from[ri] = i;
    }
    if (lair) {
      x = tileCx(lair.tx);
      y = tileCy(lair.ty);
      lairId = lair.id;
    } else if (onMap) {
      // Its lair is cleared: nothing comes.
      return;
    } else {
      // A shire with no such lair: out of the woods (wolves), or over the edge of the map.
      const plot = edgePlot(w, rule.kind === 'wolf');
      x = tileCx(tileTx(plot));
      y = tileCy(tileTy(plot));
    }
  }
  let came = 0;
  for (let i = 0; i < size; i++) {
    const off = SPREAD[i % SPREAD.length] as readonly [number, number];
    const f = spawnFoe(w, rule.kind, x + off[0], y + off[1], lairId);
    if (!f) continue;
    came++;
    if (party !== 0) joinParty(w, f, party);
  }
  if (came === 0) return;
  // Once per party: a second horn or howl within a second is dropped by the voice limiter.
  if (rule.kind === 'raider') w.events.emit('sfx', { id: 'horn', x });
  else if (rule.kind === 'wolf') w.events.emit('sfx', { id: 'wolf', x });
}

const directorSystem: System = {
  name: 'director',
  update(w) {
    if (w.phase !== 'play') return;
    const rules = w.shire.threats;
    const st = stateOf(w);
    const season = (w.cal.year - 1) * 4 + w.cal.season;
    const into = w.run.time - season * SEASON_SECONDS;
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i] as ThreatRule;
      const first = rule.every / 2;
      if (st.season[i] !== season) {
        st.season[i] = season;
        // A reign joined part-way through a season (`?t=`) doesn't get that season's
        // earlier parties all at once.
        st.sent[i] = into < first ? 0 : Math.floor((into - first) / rule.every) + 1;
      }
      if (w.cal.year < rule.fromYear || !rule.seasons.includes(w.cal.season)) continue;
      if (into + 1e-9 < first + (st.sent[i] as number) * rule.every) continue;
      st.sent[i] = (st.sent[i] as number) + 1;
      if (!w.terror.arrived) sendParty(w, rule, st, i);
    }
  },
};

export const directorModule: GameModule = {
  name: 'director',
  init(w) {
    stateOf(w);
  },
  systems: [directorSystem],
};

// Headless runs: the sim modules only, a bot on the controls, no DOM. Used by the
// smoke test here and by balance and playthrough tests the integration ticket adds.
import { BUILDINGS } from '../../src/content/buildings';
import type { GameEvents } from '../../src/engine/events';
import { createHeadlessGame, type Game } from '../../src/game/game';
import { skipErrands } from '../../src/game/errands';
import { startRun } from '../../src/game/rules';
import { countHeroes, countHouses } from '../../src/sim/queries';
import type { ShireDef } from '../../src/content/shires';
import { FACTIONS, type FactionId, type RealmId } from '../../src/sim/types';
import { reignSeconds, type World } from '../../src/sim/world';
import type { Bot } from './bots';

export const DT = 1 / 60;

/** Every event type, so a run's log and hash cover all of them. Append with GameEvents. */
export const EVENT_TYPES: readonly (keyof GameEvents)[] = [
  'runStarted',
  'scoreChanged',
  'runOver',
  'songRequested',
  'sfx',
  'shake',
  'hitstop',
  'haptic',
  'toast',
  'pauseRequested',
  'dayPassed',
  'seasonChanged',
  'buildingPlaced',
  'buildingFinished',
  'buildingRazed',
  'commandRejected',
  'houseChanged',
  'folkArrived',
  'folkLeft',
  'tithePaid',
  'almsArrived',
  'petitionRaised',
  'petitionAnswered',
  'promiseJudged',
  'doomProclaimed',
  'foeSpawned',
  'foeDied',
  'foeFled',
  'foeStruck',
  'hit',
  'shot',
  'buildingDamaged',
  'buildingDestroyed',
  'lairCleared',
  'heroArrived',
  'heroLeveled',
  'heroDied',
  'bountyPosted',
  'bountyPaid',
  'terrorArrived',
  'terrorSlain',
  'charterGoalMet',
  'reignEnded',
  'chronicle',
  'favorTier',
  'oathsOffered',
  'oathSworn',
  'oathJudged',
  'errandStarted',
  'errandDone',
  'buildingUnlocked',
];

/** Too frequent to be worth reading in a log (still hashed). */
const NOISY = new Set<keyof GameEvents>([
  'sfx',
  'shake',
  'hitstop',
  'haptic',
  'dayPassed',
  'hit',
  'shot',
]);

export interface LoggedEvent {
  tick: number;
  type: keyof GameEvents;
  /** Payload snapshot, serialized at emit time. */
  data: string;
}

export type Outcome = 'victory' | 'death' | 'timeout';

export interface SimResult {
  outcome: Outcome;
  /** Run time at the end, seconds. */
  endT: number;
  ticks: number;
}

export interface RunStats {
  seed: string;
  bot: string;
  /** The town at the end of the run. */
  folk: number;
  food: number;
  wood: number;
  silver: number;
  mood: number;
  buildings: number;
  renown: number;
  /** Foe and hero spawns refused by a full pool: should stay 0. */
  droppedSpawns: number;
  /** Charter goals met at the end, and how many there are. */
  goalsMet: number;
  goals: number;
  /** 0 none, 1 bronze, 2 silver, 3 gold: as the judgement would award it. */
  torc: number;
  cause: string | null;
  buildingsLost: number;
  heroesLost: number;
  terrorSlain: boolean;
  /** Reign time at which the terror arrived (-1: never). */
  terrorAt: number;
  /** A store went negative or NaN at some tick. */
  badStores: boolean;
  /** Houses at level 2 or better, and at level 3, at the end. */
  crofts: number;
  longhouses: number;
  heroes: number;
  lairsCleared: number;
  /** Oaths sworn at the spring sittings, and how they were judged. */
  oathsSworn: number;
  oathsKept: number;
  oathsBroken: number;
  /** `run.oathRenown` and `run.errandRenown` at the end. */
  oathRenown: number;
  errandRenown: number;
  /** Errands done, and how long the shire's chain is. */
  errandsDone: number;
  errands: number;
  /** Favor at the end, in `FACTIONS` order, and the extremes it reached during the reign. */
  favor: number[];
  favorMin: number;
  favorMax: number;
  /** Times any faction crossed into another tier. */
  tierMoves: number;
  /** The reign's length in seconds (its last Yule). */
  reignSeconds: number;
  /** Every oath judged: its template id and whether it was kept. */
  oathLog: { id: string; kept: boolean; renown: number }[];
  /** Seconds spent with no woodcutter standing and too little wood to raise one: a dead end. */
  woodless: number;
}

export interface SimRun {
  /** Readable log (noisy events left out). */
  events: LoggedEvent[];
  /** FNV-1a over every event plus the final world state: equal for equal seed and bot. */
  hash: string;
  result: SimResult;
  stats: RunStats;
}

export interface SimOptions {
  /** Default: the first shire. */
  shire?: RealmId;
  /** The Wyrdmark's generated shire (with `shire: 'wyrdmark'`). */
  shireDef?: ShireDef;
  /** The plain town: no errand chain, everything offered at once (`skipErrands`). */
  noErrands?: boolean;
  /** Start this many seconds into the run (the `?t=` hook). */
  startT?: number;
  /** Called after every tick (for test probes). */
  onTick?: (w: World) => void;
}

/** Builds a game exactly as GameScene.enter does, minus input, fx, the play UI and audio. */
export function createSimGame(seed: string, opts: SimOptions = {}): Game {
  const game = createHeadlessGame({ seed, shire: opts.shire, shireDef: opts.shireDef });
  startRun(game.world, opts.startT ?? 0);
  return game;
}

/** The world of a fresh sim game, for tests that only inspect the starting state. */
export function createSimWorld(seed: string, opts: SimOptions = {}): World {
  return createSimGame(seed, opts).world;
}

const FNV_OFFSET = 0x811c9dc5;
function fnv(h: number, s: string): number {
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Plays one reign until `runOver`, or for `seconds` of sim time, whichever is first. */
export function runSim(seed: string, bot: Bot, seconds: number, opts: SimOptions = {}): SimRun {
  // Listeners go on before the run starts, so the log opens with `runStarted`.
  const game = createHeadlessGame({ seed, shire: opts.shire, shireDef: opts.shireDef });
  const w = game.world;
  if (opts.noErrands) skipErrands(w);
  const events: LoggedEvent[] = [];
  const stats: RunStats = {
    seed,
    bot: bot.name,
    folk: 0,
    food: 0,
    wood: 0,
    silver: 0,
    mood: 0,
    buildings: 0,
    renown: 0,
    droppedSpawns: 0,
    goalsMet: 0,
    goals: 0,
    torc: 0,
    cause: null,
    buildingsLost: 0,
    heroesLost: 0,
    terrorSlain: false,
    terrorAt: -1,
    badStores: false,
    crofts: 0,
    longhouses: 0,
    heroes: 0,
    lairsCleared: 0,
    oathsSworn: 0,
    oathsKept: 0,
    oathsBroken: 0,
    oathRenown: 0,
    errandRenown: 0,
    errandsDone: 0,
    errands: w.shire.errands?.length ?? 0,
    favor: [],
    favorMin: 100,
    favorMax: 0,
    tierMoves: 0,
    reignSeconds: reignSeconds(w),
    woodless: 0,
    oathLog: [],
  };
  let hash = FNV_OFFSET;
  let over = false;
  for (const type of EVENT_TYPES) {
    w.events.on(type, (payload: unknown) => {
      const data = JSON.stringify(payload);
      hash = fnv(hash, `${w.tick}|${type}|${data}`);
      if (!NOISY.has(type)) events.push({ tick: w.tick, type, data });
    });
  }
  w.events.on('runOver', () => {
    over = true;
  });
  w.events.on('buildingDestroyed', () => {
    stats.buildingsLost++;
  });
  w.events.on('heroDied', (e) => {
    if (e.kind !== 'fyrd') stats.heroesLost++;
  });
  w.events.on('terrorArrived', () => {
    stats.terrorAt = w.run.time;
  });
  w.events.on('oathJudged', (e) => {
    if (e.kept) stats.oathsKept++;
    else stats.oathsBroken++;
    stats.oathLog.push({ id: e.id, kept: e.kept, renown: e.renown });
  });
  w.events.on('favorTier', () => {
    stats.tierMoves++;
  });
  w.events.on('seasonChanged', () => {
    for (const f of FACTIONS) {
      const v = w.town.favor[f as FactionId];
      if (v < stats.favorMin) stats.favorMin = v;
      if (v > stats.favorMax) stats.favorMax = v;
    }
  });

  startRun(w, opts.startT ?? 0);
  w.god = bot.god;
  bot.start(w);
  const limit = Math.round(seconds / DT);
  let ticks = 0;
  while (ticks < limit && !over) {
    bot.decide(w);
    game.step(DT);
    ticks++;
    const tn = w.town;
    if (!(tn.food >= 0 && tn.wood >= 0 && tn.silver >= 0 && tn.folk >= 0)) stats.badStores = true;
    if (ticks % 60 === 0 && tn.wood < BUILDINGS.woodcutter.wood && !w.terror.arrived) {
      if (!w.buildings.some((b) => b.kind === 'woodcutter')) stats.woodless++;
    }
    opts.onTick?.(w);
  }
  const t = w.town;
  stats.folk = t.folk;
  stats.food = t.food;
  stats.wood = t.wood;
  stats.silver = t.silver;
  stats.mood = t.mood;
  stats.buildings = w.buildings.length;
  stats.renown = w.run.score;
  stats.droppedSpawns = w.foes.droppedSpawns + w.heroes.droppedSpawns;
  stats.goals = w.charterMet.length;
  stats.goalsMet = w.charterMet.filter(Boolean).length;
  stats.cause = w.run.cause;
  stats.crofts = countHouses(w, 2);
  stats.longhouses = countHouses(w, 3);
  stats.heroes = countHeroes(w);
  stats.lairsCleared = w.lairsCleared;
  stats.terrorSlain = w.terror.slain;
  stats.oathsSworn = w.run.stats.oaths;
  stats.oathRenown = w.run.oathRenown;
  stats.errandRenown = w.run.errandRenown;
  stats.errandsDone = w.errand.done;
  stats.favor = FACTIONS.map((f) => w.town.favor[f]);
  if (w.run.victory) {
    const all = stats.goalsMet === stats.goals;
    stats.torc = all ? (w.run.score >= w.shire.goldRenown ? 3 : 2) : 1;
  }
  hash = fnv(
    hash,
    `${w.tick}|${w.run.time}|${t.food}|${t.wood}|${t.silver}|${t.folk}|${t.mood}|${w.buildings.length}`,
  );
  return {
    events,
    hash: hash.toString(16).padStart(8, '0'),
    result: {
      outcome: w.run.victory === null ? 'timeout' : w.run.victory ? 'victory' : 'death',
      endT: w.run.time,
      ticks,
    },
    stats,
  };
}

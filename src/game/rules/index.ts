import { FAVOR, RENOWN } from '../../content/economy';
import { GOAL_LINES, fill, variant } from '../../content/lines';
import type { CharterGoal } from '../../content/shires';
import { countBuildings, countHouses, needMet } from '../../sim/queries';
import { FACTIONS, type EndCause, type FactionId, type Hero, type RealmId } from '../../sim/types';
import { reignSeconds, type System, type World } from '../../sim/world';
import { stepSim } from '../../sim/stepper';
import { reeveBot, SKILLS } from '../bots';
import type { GameModule } from '../module';

// The scorekeeping: charter goals and renown recounted every day, and the three ways a
// reign ends. Rules: docs/design.md → "The run", "Scoring".

/** One line of the renown breakdown. */
export interface RenownPart {
  label: string;
  amount: number;
}

/** What the Charter sheet, the judgement screen and `recordReign` need to know about a reign. */
export interface ReignSummary {
  shire: RealmId;
  /** The shire's name (a Wyrdmark's is generated). */
  shireName: string;
  /** null while the reign is still being played. */
  victory: boolean | null;
  cause: EndCause | null;
  renown: number;
  goals: { text: string; met: boolean }[];
  goalsMet: number;
  /** The shire's `goldRenown`. */
  goldRenown: number;
  terrorSlain: boolean;
  folk: number;
  lairsCleared: number;
  /** The renown breakdown, non-zero parts only. The amounts add up to `renown`. */
  parts: RenownPart[];
}

/** The renown terms, in the order design → Scoring lists them. */
const PART_LABELS = [
  'Folk',
  'Crofts',
  'Longhouses',
  'Hoard',
  'Charter',
  'Terror slain',
  'Heroes',
  'Lairs cleared',
  'Favor',
  'Rune stones',
  'Oaths',
  'Errands',
] as const;

const scratch: number[] = new Array<number>(PART_LABELS.length).fill(0);

/** Fills `out` with each term's renown, whole numbers, in `PART_LABELS` order. */
function countParts(w: World, out: number[]): void {
  const longhouses = countHouses(w, 3);
  let goals = 0;
  for (let i = 0; i < w.charterMet.length; i++) if (w.charterMet[i]) goals++;
  let levels = 0;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (h.active && h.kind !== 'fyrd') levels += h.level - 1;
  }
  let favor = 0;
  for (let i = 0; i < FACTIONS.length; i++) {
    const above = w.town.favor[FACTIONS[i] as FactionId] - FAVOR.start;
    if (above > 0) favor += Math.floor(above * RENOWN.perFavor);
  }
  out[0] = Math.max(0, w.town.folk) * RENOWN.perFolk;
  out[1] = (countHouses(w, 2) - longhouses) * RENOWN.croft;
  out[2] = longhouses * RENOWN.longhouse;
  // The only term that can come out fractional: floored here so the parts add up to the total.
  out[3] = Math.floor(Math.max(0, w.town.silver) * RENOWN.perSilver);
  out[4] = goals * RENOWN.charterGoal;
  out[5] = w.terror.slain ? RENOWN.terrorSlain : 0;
  out[6] = levels * RENOWN.heroLevel;
  out[7] = w.lairsCleared * RENOWN.lairCleared;
  out[8] = favor;
  out[9] = countBuildings(w, 'runestone') * RENOWN.runestone;
  out[10] = Math.floor(w.run.oathRenown);
  out[11] = Math.floor(w.run.errandRenown);
}

/**
 * Renown of the town as it stands, a whole number. Charter goals count from
 * `w.charterMet` as last recounted (daily, and at the end of the reign).
 */
export function renownOf(w: World): number {
  countParts(w, scratch);
  let sum = 0;
  for (let i = 0; i < scratch.length; i++) sum += scratch[i] as number;
  // Broken oaths can bank below zero; renown itself never shows below 0.
  return Math.max(0, Math.floor(sum));
}

interface RulesState {
  /** A day began: recount when the rules system runs, after the day's work and eating. */
  dayDue: boolean;
  /** Goals already announced this reign (a goal lost and met again stays quiet). */
  announced: boolean[];
}

const states = new WeakMap<World, RulesState>();

function stateOf(w: World): RulesState {
  let s = states.get(w);
  if (!s) {
    s = { dayDue: false, announced: w.charterMet.map(() => false) };
    states.set(w, s);
  }
  return s;
}

function recount(w: World): void {
  const s = stateOf(w);
  const charter = w.shire.charter;
  for (let i = 0; i < charter.length; i++) {
    const goal = charter[i] as CharterGoal;
    const met = needMet(w, goal.need);
    w.charterMet[i] = met;
    if (met && !s.announced[i]) {
      s.announced[i] = true;
      w.events.emit('charterGoalMet', { index: i });
      w.events.emit('sfx', { id: 'goal' });
      w.events.emit('chronicle', {
        text: fill(variant(GOAL_LINES, i), { goal: goal.text }),
        tone: 'good',
      });
    }
  }
  const score = renownOf(w);
  if (score !== w.run.score) {
    const delta = score - w.run.score;
    w.run.score = score;
    w.events.emit('scoreChanged', { score, delta, x: 0, y: 0 });
  }
}

function endReign(w: World, victory: boolean, cause: EndCause): void {
  if (w.phase !== 'play') return;
  w.phase = 'over';
  w.run.victory = victory;
  w.run.cause = cause;
  recount(w);
  w.events.emit('reignEnded', { cause, victory, renown: w.run.score });
  w.events.emit('sfx', { id: victory ? 'victory' : 'defeat' });
  w.events.emit('runOver', { victory });
}

/**
 * Starts the reign, optionally `startT` seconds in. This is the "jump to moment" hook
 * (`?t=`): store screenshots and ad capture skip straight to a photogenic point.
 */
export function startRun(w: World, startT = 0): void {
  if (startT > 0) fastForward(w, startT);
  w.events.emit('runStarted', { time: w.run.time });
  // A reign joined part-way already has its song: the music cues followed the skip and
  // ask again on `runStarted`.
  if (w.run.time === 0) w.events.emit('songRequested', { id: 'hearth' });
}

const SKIP_DT = 1 / 60;

/**
 * Plays the expert bot on this world until the reign clock reads `startT`, so the town
 * found there is one a good reeve would have built: houses, heroes, whatever the shire
 * has thrown at it. Only the simulation steps (sim/stepper.ts); the bot answers the
 * petitions. Does nothing if the reign is already that far along. `world.god` is kept
 * as the caller set it.
 */
export function fastForward(w: World, startT: number): void {
  const until = Math.min(startT, reignSeconds(w));
  if (w.run.time >= until) return;
  const god = w.god;
  const bot = reeveBot(SKILLS.expert);
  bot.start(w);
  w.god = god;
  // Petitions freeze the clock for a tick or two each; the cap only guards against a stuck one.
  let ticks = Math.ceil(until / SKIP_DT) + 600;
  while (w.run.time < until - 1e-9 && w.phase === 'play' && ticks-- > 0) {
    bot.decide(w);
    // A calendar held by an errand costs the skip nothing (the hold has its own cap).
    if (w.clockHeld) ticks++;
    if (!stepSim(w, SKIP_DT)) {
      // A bare world with no game around it: only the clock can move.
      w.run.time = until;
      break;
    }
  }
}

/** The reign so far (or as it ended), read fresh from the world. Allocates: call it from UI, not per tick. */
export function summary(w: World): ReignSummary {
  const def = w.shire;
  const goals = def.charter.map((g, i) => ({ text: g.text, met: w.charterMet[i] === true }));
  countParts(w, scratch);
  const parts: RenownPart[] = [];
  let renown = 0;
  for (let i = 0; i < scratch.length; i++) {
    const amount = scratch[i] as number;
    renown += amount;
    if (amount !== 0) parts.push({ label: PART_LABELS[i] as string, amount });
  }
  renown = Math.max(0, renown);
  return {
    shire: w.run.shire,
    shireName: w.shire.name,
    victory: w.run.victory,
    cause: w.run.cause,
    renown,
    goals,
    goalsMet: goals.filter((g) => g.met).length,
    goldRenown: def.goldRenown,
    terrorSlain: w.terror.slain,
    folk: w.town.folk,
    lairsCleared: w.lairsCleared,
    parts,
  };
}

const rulesSystem: System = {
  name: 'rules',
  update(w) {
    if (w.phase !== 'play') return;
    const s = stateOf(w);
    if (s.dayDue) {
      s.dayDue = false;
      recount(w);
    }
    // Under `god` the folk never leave, so a town emptied by hand is not abandoned either.
    if (w.town.folk <= 0 && !w.god) endReign(w, false, 'abandoned');
    else if (w.run.time >= reignSeconds(w)) endReign(w, true, 'yule');
  },
};

export const rulesModule: GameModule = {
  name: 'rules',
  init(w) {
    const s = stateOf(w);
    w.events.on('dayPassed', () => {
      s.dayDue = true;
    });
    w.events.on('buildingDestroyed', (e) => {
      if (e.kind === 'hall') endReign(w, false, 'hallBurned');
    });
  },
  systems: [rulesSystem],
};

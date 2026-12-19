// The Wyrdmark: a shire generated from a six-digit seed and a depth. Pure: the same input
// gives the same ShireDef on every device. The seed decides the land, the troubles, the
// terror and the charter; the depth only turns their numbers.
import { WYRD, WYRD_BLURB, WYRD_CHARTER, WYRD_NAMES, type WyrdGoalKind } from '../content/wyrd';
import { ALL, ETTINS, RAIDERS, WIGHTS, WOLVES, type ThreatRule } from '../content/shireParts';
import type { CharterGoal, ShireDef } from '../content/shires';
import { createRng, type Rng } from '../engine/rng';
import type { FoeKind, LairKind, Need } from '../sim/types';
import { generateLand, planLand, type LandPlan } from './land';

export { landFault, type LandPlan } from './land';

/** "004217" for 4217. */
export function seedText(seed: number): string {
  const n = Number.isFinite(seed) ? Math.floor(seed) : 0;
  return String(Math.max(0, Math.min(WYRD.seedMax, n))).padStart(6, '0');
}

/** The world's seed string for a Wyrdmark reign (the sim's rng, not the land's). */
export function wyrdRunSeed(seed: number, depth: number): string {
  return `wyrd-${seedText(seed)}-${depth}`;
}

/** A seed from a number in 0..1 (the caller's `Math.random()`, outside the sim). */
export function randomSeed(u: number): number {
  const n = Math.floor((Number.isFinite(u) ? u : 0) * (WYRD.seedMax + 1));
  return Math.max(0, Math.min(WYRD.seedMax, n));
}

/** The seed typed as one to six digits (spaces around it allowed), or null. */
export function parseSeed(text: string): number | null {
  const t = text.trim();
  return /^[0-9]{1,6}$/.test(t) ? Number(t) : null;
}

const LAIR_TERROR: Readonly<Record<LairKind, FoeKind>> = {
  den: 'greyback',
  barrow: 'barrowking',
  cave: 'grumgrim',
};
const GOAL_KINDS = Object.keys(WYRD_CHARTER) as WyrdGoalKind[];

/** Everything the seed decides, before depth. */
export interface WyrdPlan {
  land: LandPlan;
  map: readonly string[];
  /** Draws the land took; 0 means the fallback layout was used. */
  attempts: number;
  name: string;
  threats: readonly ThreatRule[];
  terror: FoeKind;
  goals: readonly { kind: WyrdGoalKind; base: number }[];
}

function count(map: readonly string[], chars: string): number {
  let n = 0;
  for (const row of map) for (const ch of row) if (chars.includes(ch)) n++;
  return n;
}

function nameOf(rng: Rng): string {
  const first = rng.pick(WYRD_NAMES.first);
  let e = rng.int(0, WYRD_NAMES.endings.length - 1);
  // "Wulfford", "Hartton": step on to an ending that doesn't double the letter.
  while ((WYRD_NAMES.endings[e] as string)[0] === first[first.length - 1])
    e = (e + 1) % WYRD_NAMES.endings.length;
  return first + (WYRD_NAMES.endings[e] as string);
}

/** The seed's part of the work. Each piece has its own fork, so tuning one leaves the others be. */
export function planWyrdmark(seed: number): WyrdPlan {
  const rng = createRng('wyrdmark:' + seedText(seed));
  const land = planLand(rng.fork('plan'));
  const { map, attempts } = generateLand(rng.fork('land'), land);

  const tr = rng.fork('threats');
  const threats: ThreatRule[] = [];
  const terrors: FoeKind[] = ['hrimfang'];
  const landings = count(map, 'L') > 0;
  // Each rule's pace is turned a little by the seed, as the scripted shires turn theirs.
  const turned = (rule: ThreatRule): ThreatRule => ({
    ...rule,
    every: rule.every + tr.int(-1, 1) * (rule.every >= 20 ? 2 : 1),
  });
  const has = (kind: LairKind): boolean => land.lairs.includes(kind);
  if (has('den')) threats.push(turned(WOLVES));
  if (has('barrow')) threats.push(turned(WIGHTS));
  if (landings) threats.push(turned(RAIDERS));
  if (has('cave')) threats.push(turned(ETTINS));
  for (const kind of land.lairs) terrors.push(LAIR_TERROR[kind]);
  if (landings) terrors.push('skarde');
  const terror = tr.pick(terrors);

  const cr = rng.fork('charter');
  const kinds = [...GOAL_KINDS];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = cr.int(0, i);
    const t = kinds[i] as WyrdGoalKind;
    kinds[i] = kinds[j] as WyrdGoalKind;
    kinds[j] = t;
  }
  const chosen = kinds.slice(0, 3);
  const goals = GOAL_KINDS.filter((k) => chosen.includes(k)).map((kind) => {
    const c = WYRD_CHARTER[kind];
    return { kind, base: c.min + c.step * cr.int(0, Math.round((c.max - c.min) / c.step)) };
  });

  return { land, map, attempts, name: nameOf(rng.fork('name')), threats, terror, goals };
}

function scaleThreat(rule: ThreatRule, depth: number): ThreatRule {
  const more = Math.floor((depth - 1) / WYRD.partyDepths);
  const max = rule.max + Math.min(WYRD.capBonus, more);
  const pace = Math.max(WYRD.everyFloor, Math.pow(WYRD.everyPerDepth, depth - 1));
  return {
    ...rule,
    party: Math.min(max, rule.party + more),
    max,
    every: Math.max(WYRD.everyMin, Math.round(rule.every * pace * 10) / 10),
  };
}

function goalOf(kind: WyrdGoalKind, base: number, depth: number, lairs: number): CharterGoal {
  const c = WYRD_CHARTER[kind];
  const scaled = Math.round((base * (1 + WYRD.charterPerDepth * (depth - 1))) / c.round) * c.round;
  const n = Math.min(kind === 'lairs' ? Math.min(c.cap, lairs) : c.cap, scaled);
  let text: string;
  let need: Need;
  switch (kind) {
    case 'folk':
      text = `${n} folk`;
      need = { folk: n };
      break;
    case 'crofts':
      text = `${n} crofts`;
      need = { houses: { level: 2, count: n } };
      break;
    case 'longhouses':
      text = `${n} longhouses`;
      need = { houses: { level: 3, count: n } };
      break;
    case 'silver':
      text = `${n} silver in the hoard`;
      need = { silver: n };
      break;
    case 'lairs':
      text = n === 1 ? 'A lair cleared' : `${n} lairs cleared`;
      need = { lairsCleared: n };
      break;
    default:
      text = n === 1 ? 'A rune stone' : `${n} rune stones`;
      need = { building: { kind: 'runestone', count: n } };
  }
  return { text, need };
}

function blurbOf(threats: readonly ThreatRule[], terror: FoeKind): string {
  const words = threats.map((t) => WYRD_BLURB.threat[t.kind]);
  const all = Object.values(WYRD_BLURB.threat);
  let first: string;
  if (words.length >= all.length) first = WYRD_BLURB.every;
  else if (words.length === all.length - 1) {
    first = `All but ${all.find((w) => !words.includes(w)) as string}.`;
  } else {
    const s = words.join(' and ');
    first = `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
  }
  const tail = WYRD_BLURB.terror[terror as keyof typeof WYRD_BLURB.terror];
  return tail ? `${first} ${tail}` : first;
}

const round2 = (x: number): number => Math.round(x * 100) / 100;

export function generateWyrdmark(seed: number, depth: number): ShireDef {
  const d = Math.max(1, Number.isFinite(depth) ? Math.floor(depth) : 1);
  const plan = planWyrdmark(seed);
  const threats = plan.threats.map((t) => scaleThreat(t, d));
  const lairs = plan.land.lairs.length;
  return {
    name: plan.name,
    blurb: blurbOf(plan.threats, plan.terror),
    map: plan.map,
    start: { ...WYRD.start },
    buildings: ALL,
    charter: plan.goals.map((g) => goalOf(g.kind, g.base, d, lairs)),
    goldRenown: WYRD.goldBase + WYRD.goldPerDepth * (d - 1),
    threats,
    terror: plan.terror,
    years: WYRD.years,
    terrorMul: {
      hp: round2(1 + WYRD.terrorHpPerDepth * (d - 1)),
      dmg: round2(1 + WYRD.terrorDmgPerDepth * (d - 1)),
    },
    depth: d,
  };
}

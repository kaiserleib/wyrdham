// The half of the economy that is about people: they eat, burn wood in winter, feel a
// mood, arrive and leave, better their own houses and pay tithe. Rules: docs/design.md
// → "The economy" and "Houses". Every number is in content/economy.ts.
import { ECON, FAVOR, FOLK, HOUSES } from '../../content/economy';
import { HEIRLOOM_RULES } from '../../content/heirlooms';
import { tileCx } from '../../sim/grid';
import { covered } from '../../sim/queries';
import type { Building } from '../../sim/types';
import type { System, World } from '../../sim/world';
import type { GameModule } from '../module';

const WINTER = 3;
// Stores are sums of tenths, so "enough" and "none left" need a little slack.
const EPS = 1e-9;

interface FolkState {
  /** Days and season turns announced by the calendar and not yet lived through. */
  days: number;
  turns: number;
  /** The first `seasonChanged` only opens the reign: no tithe is due and no mod is older. */
  begun: boolean;
  /** Consecutive days toward the next newcomer, the next leaver, the next to starve out. */
  arriveT: number;
  leaveT: number;
  starveT: number;
}

const states = new WeakMap<World, FolkState>();

function stateOf(w: World): FolkState {
  let st = states.get(w);
  if (!st) {
    st = { days: 0, turns: 0, begun: false, arriveT: 0, leaveT: 0, starveT: 0 };
    states.set(w, st);
  }
  return st;
}

function isHouse(b: Building): boolean {
  return b.kind === 'cot' && b.buildT <= 0;
}

function hallStands(w: World): boolean {
  for (let i = 0; i < w.buildings.length; i++) {
    if ((w.buildings[i] as Building).kind === 'hall') return true;
  }
  return false;
}

// --- Houses -----------------------------------------------------------------------------

export interface HouseNeeds {
  fed: boolean;
  well: boolean;
  ale: boolean;
  minster: boolean;
}

function fillNeeds(w: World, b: Building, level: number, out: HouseNeeds): HouseNeeds {
  // A haunted house fails everything it is asked for; a cot is asked for nothing.
  const ok = b.hauntT <= 0;
  out.fed = level < 2 || (ok && !w.town.hungry);
  out.well = level < 2 || (ok && covered(w, 'well', b.tx, b.ty));
  out.ale = level < 3 || (ok && covered(w, 'alehouse', b.tx, b.ty));
  out.minster = level < 3 || (ok && covered(w, 'minster', b.tx, b.ty));
  return out;
}

function holds(n: HouseNeeds): boolean {
  return n.fed && n.well && n.ale && n.minster;
}

const scratchNeeds: HouseNeeds = { fed: true, well: true, ale: true, minster: true };

/**
 * Which needs of house level `level` this house meets right now. A need the level does
 * not ask for is true, so the house qualifies for `level` when all four are.
 */
export function houseNeeds(w: World, b: Building, level: 1 | 2 | 3): HouseNeeds {
  return fillNeeds(w, b, level, { fed: true, well: true, ale: true, minster: true });
}

const STATUS_MAX = 34;
const missing: string[] = [];

function listed(n: number): string {
  let s = missing[0] as string;
  for (let i = 1; i < n; i++) s += (i === n - 1 ? ' and ' : ', ') + (missing[i] as string);
  return s;
}

/** "Croft. Wants ale and a minster.": as many of the unmet needs as the card has room for. */
function phrase(name: string, verb: string, n: HouseNeeds): string {
  missing.length = 0;
  if (!n.fed) missing.push('food');
  if (!n.well) missing.push('a well');
  if (!n.ale) missing.push('ale');
  if (!n.minster) missing.push('a minster');
  for (let k = missing.length; k > 1; k--) {
    const s = `${name}. ${verb} ${listed(k)}.`;
    if (s.length <= STATUS_MAX) return s;
  }
  return `${name}. ${verb} ${listed(1)}.`;
}

/** The building card's status line for a house, at most 34 characters. '' for other kinds. */
export function houseStatus(w: World, b: Building): string {
  if (b.kind !== 'cot') return '';
  if (b.buildT > 0) return 'Being raised.';
  if (b.hauntT > 0) return 'Haunted!';
  const name = HOUSES.names[b.level - 1] as string;
  if (b.level > 1 && !holds(fillNeeds(w, b, b.level, scratchNeeds))) {
    return phrase(name, 'Lacks', scratchNeeds);
  }
  if (b.level === 3) return `${name}. Content.`;
  if (!holds(fillNeeds(w, b, b.level + 1, scratchNeeds))) {
    return phrase(name, 'Wants', scratchNeeds);
  }
  const left = Math.max(1, HOUSES.upgradeDays - b.okDays);
  const next = (HOUSES.names[b.level] as string).toLowerCase();
  return `${name}. A ${next} in ${left} day${left === 1 ? '' : 's'}.`;
}

function setLevel(w: World, b: Building, to: 1 | 2 | 3): void {
  const from = b.level;
  b.level = to;
  b.maxHp = HOUSES.hp[to - 1] as number;
  b.hp = to > from ? b.maxHp : Math.min(b.hp, b.maxHp);
  b.okDays = 0;
  b.badDays = 0;
  w.events.emit('houseChanged', { id: b.id, tx: b.tx, ty: b.ty, from, to });
  w.events.emit('sfx', { id: to > from ? 'house_up' : 'house_down', x: tileCx(b.tx) });
}

function houseDay(w: World, b: Building): void {
  // While the fyrd is out nobody pours ale or rings the bell: houses neither better
  // themselves nor slide back for it, or the doom would cost a street its longhouses.
  if (w.moot.fyrdT > 0) return;
  const level = b.level;
  if (level < 3 && holds(fillNeeds(w, b, level + 1, scratchNeeds))) b.okDays++;
  else b.okDays = 0;
  if (level > 1 && !holds(fillNeeds(w, b, level, scratchNeeds))) b.badDays++;
  else b.badDays = 0;
  if (level < 3 && b.okDays >= HOUSES.upgradeDays) setLevel(w, b, (level + 1) as 2 | 3);
  else if (level > 1 && b.badDays >= HOUSES.downgradeDays) setLevel(w, b, (level - 1) as 1 | 2);
}

// --- Mood -------------------------------------------------------------------------------

export interface MoodPart {
  label: string;
  amount: number;
}

function part(out: MoodPart[] | null, label: string, amount: number): number {
  if (out && amount !== 0) out.push({ label, amount });
  return amount;
}

function modLabel(id: string): string {
  const s = id.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The unclamped mood target; every non-zero part is also pushed onto `out`. */
function moodSum(w: World, out: MoodPart[] | null): number {
  const t = w.town;
  let houses = 0;
  let ale = 0;
  let minster = 0;
  let stones = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.buildT > 0) continue;
    if (b.kind === 'runestone') stones++;
    if (b.kind !== 'cot') continue;
    houses++;
    if (covered(w, 'alehouse', b.tx, b.ty)) ale++;
    if (covered(w, 'minster', b.tx, b.ty)) minster++;
  }
  const homeless = t.folk > 0 ? Math.max(0, t.folk - t.beds) / t.folk : 0;
  const favor = (t.favor.ceorls + t.favor.thegns + t.favor.monks) / 3;

  let sum = part(out, 'The burh', FOLK.moodBase);
  sum += t.hungry ? part(out, 'Hungry', FOLK.hungry) : part(out, 'Fed', FOLK.fed);
  sum += part(out, 'No bed', homeless * FOLK.homeless);
  if (houses > 0) {
    sum += part(out, 'Ale', (ale / houses) * FOLK.ale);
    sum += part(out, 'Minster', (minster / houses) * FOLK.minster);
  }
  sum += part(out, 'Rune stones', Math.min(stones, FOLK.runestoneCap) * FOLK.runestone);
  if (t.cold) sum += part(out, 'Cold', FOLK.cold);
  sum += part(out, 'Fear', -t.fear);
  for (let i = 0; i < t.mods.length; i++) {
    const m = t.mods[i]!;
    sum += part(out, modLabel(m.id), m.amount);
  }
  sum += part(out, 'Favor', (favor - FAVOR.start) / FOLK.favorDivisor);
  return sum;
}

/**
 * What the mood target is made of right now, non-zero parts only, in formula order
 * (their sum, clamped 0..100, is the target). Allocates: call it when a sheet opens.
 */
export function moodParts(w: World): MoodPart[] {
  const out: MoodPart[] = [];
  moodSum(w, out);
  return out;
}

function moodDay(w: World): void {
  const t = w.town;
  t.moodTarget = Math.max(0, Math.min(100, moodSum(w, null)));
  const d = t.moodTarget - t.mood;
  t.mood = Math.abs(d) <= FOLK.moodStep ? t.moodTarget : t.mood + Math.sign(d) * FOLK.moodStep;
  t.fear = Math.max(0, t.fear - FOLK.fearFade);
}

// --- Tithe ------------------------------------------------------------------------------

/** What one ordinary tithe would pay right now, in whole silver. */
export function titheNow(w: World): number {
  let sum = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (!isHouse(b) || b.hauntT > 0) continue;
    const base = ECON.tithe[b.level - 1] as number;
    sum += covered(w, 'market', b.tx, b.ty) ? base * ECON.marketTitheMul : base;
  }
  if (w.town.favor.monks >= FAVOR.boon) sum *= FAVOR.monksBoon;
  if (w.perks.writ) sum *= HEIRLOOM_RULES.writMul;
  return Math.floor(sum + EPS);
}

function seasonTurn(w: World): void {
  const silver = titheNow(w);
  if (silver > 0) {
    w.town.silver += silver;
    w.events.emit('tithePaid', { silver });
    w.events.emit('sfx', { id: 'coins' });
  }
  const mods = w.town.mods;
  for (let i = mods.length - 1; i >= 0; i--) {
    if (--mods[i]!.seasonsLeft <= 0) mods.splice(i, 1);
  }
}

// --- The day ----------------------------------------------------------------------------

function leave(w: World, cause: 'mood' | 'hunger'): void {
  if (w.god || w.town.folk <= FOLK.floor) return;
  w.town.folk--;
  w.events.emit('folkLeft', { count: 1, cause });
  w.events.emit('sfx', { id: 'folk_leave' });
}

function comingsAndGoings(w: World, st: FolkState): void {
  const t = w.town;
  if (t.mood >= FOLK.arriveMood && t.folk < t.beds) {
    const days = t.mood >= FOLK.eagerMood ? FOLK.eagerDays : FOLK.arriveDays;
    const wait = w.perks.harp ? Math.max(1, days - HEIRLOOM_RULES.harpDays) : days;
    if (++st.arriveT >= wait) {
      st.arriveT = 0;
      t.folk++;
      w.events.emit('folkArrived', { count: 1 });
      w.events.emit('sfx', { id: 'folk_arrive' });
    }
  } else st.arriveT = 0;

  if (t.mood < FOLK.leaveMood) {
    if (++st.leaveT >= FOLK.leaveDays) {
      st.leaveT = 0;
      leave(w, 'mood');
    }
  } else st.leaveT = 0;

  if (t.hungry) {
    if (++st.starveT >= FOLK.starveDays) {
      st.starveT = 0;
      leave(w, 'hunger');
    }
  } else st.starveT = 0;
}

function day(w: World, st: FolkState): void {
  const t = w.town;
  const hall = hallStands(w);
  const winter = w.cal.season === WINTER;

  let beds = hall ? HOUSES.hallBeds : 0;
  let houses = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (!isHouse(b)) continue;
    houses++;
    beds += HOUSES.beds[b.level - 1] as number;
  }
  t.beds = beds;

  const eat = t.folk * ECON.eatPerFolk;
  t.hungry = t.food + EPS < eat;
  t.food = t.hungry || t.food - eat < EPS ? 0 : t.food - eat;

  t.cold = false;
  if (winter) {
    const burn = houses * ECON.hearthPerHouse + (hall ? ECON.hearthHall : 0);
    t.cold = t.wood + EPS < burn;
    t.wood = t.cold || t.wood - burn < EPS ? 0 : t.wood - burn;
  }

  if (winter && !t.almsGiven && t.food <= 0 && w.cal.year <= FOLK.almsLastYear) {
    t.almsGiven = true;
    t.food = FOLK.almsFood;
    // The cart is in time for supper.
    if (t.hungry) {
      t.hungry = false;
      t.food = Math.max(0, t.food - eat);
    }
    w.events.emit('almsArrived', { food: FOLK.almsFood });
    w.events.emit('chronicle', { text: 'A cart of grain from the abbey. No note.', tone: 'good' });
  }

  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (isHouse(b)) houseDay(w, b);
  }

  moodDay(w);
  // With the hall gone the reign is ending (rules module): nobody comes or goes.
  if (hall) comingsAndGoings(w, st);
}

const folkSystem: System = {
  name: 'folk',
  update(w, dt) {
    for (let i = 0; i < w.buildings.length; i++) {
      const b = w.buildings[i] as Building;
      if (b.hauntT > 0) b.hauntT = Math.max(0, b.hauntT - dt);
    }
    // The calendar's announcements are lived through here, not in the listeners, so the
    // day's eating always comes after the day's harvest whatever order `works` uses.
    const st = stateOf(w);
    while (st.turns > 0) {
      st.turns--;
      seasonTurn(w);
    }
    while (st.days > 0) {
      st.days--;
      day(w, st);
    }
  },
};

export const folkModule: GameModule = {
  name: 'folk',
  init(w) {
    const st = stateOf(w);
    w.events.on('dayPassed', () => {
      st.days++;
    });
    w.events.on('seasonChanged', () => {
      if (st.begun) st.turns++;
      else st.begun = true;
    });
  },
  systems: [folkSystem],
};

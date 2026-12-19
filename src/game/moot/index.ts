// The moot: one petition each autumn, the spring oath sitting, promises and oaths judged
// when their seasons run out (and all of them at the last Yule), the four dooms, and
// faction favor. Rules: docs/design.md → "The moot" and "Oaths". Every number is in
// content/moot.ts, content/oaths.ts and content/economy.ts (FAVOR).
import { BUILDINGS } from '../../content/buildings';
import { FAVOR, HOUSES } from '../../content/economy';
import { HEIRLOOM_RULES } from '../../content/heirlooms';
import { fill, PROMISE_LINES, variant } from '../../content/lines';
import { DOOM_RULES, DOOMS, MOOT_RULES, PETITIONS, type PetitionDef } from '../../content/moot';
import { OATH_RULES, OATH_TEXT, OATHS, type OathTemplate } from '../../content/oaths';
import { onCommand } from '../../sim/commands';
import { canDoom, countBuildings, countHouses, doomSilver, needMet } from '../../sim/queries';
import {
  DOOM_IDS,
  FACTIONS,
  type ActivePromise,
  type DoomId,
  type Effect,
  type FactionId,
  type Hero,
  type Lair,
  type Need,
  type OathOffer,
} from '../../sim/types';
import { reignSeconds, reignYears, type System, type World } from '../../sim/world';
import { titheNow } from '../folk';
import type { GameModule } from '../module';
import { staffTown } from '../works';

const SPRING = 0;
const AUTUMN = 2;
/** `ActivePromise.petitionId` of a sworn oath is this + the template's id. */
export const OATH_PREFIX = 'oath:';
/** A mood push from an `Effect` lasts this many seasons unless it says otherwise. */
const MOOD_SEASONS = 4;
/** Mood mod ids for a judged promise: the folk module shows them as "Promise kept/broken". */
const KEPT_MOD = 'promise_kept';
const BROKEN_MOD = 'promise_broken';

interface MootState {
  /** Season turns and petition days announced by the calendar and not yet acted on. */
  turns: number;
  petitionDue: boolean;
  oathsDue: boolean;
  /** The first `seasonChanged` only opens the reign: nothing is a season older yet. */
  begun: boolean;
}

const states = new WeakMap<World, MootState>();

function stateOf(w: World): MootState {
  let st = states.get(w);
  if (!st) {
    st = { turns: 0, petitionDue: false, oathsDue: false, begun: false };
    states.set(w, st);
  }
  return st;
}

function petitionById(id: string): PetitionDef | undefined {
  for (let i = 0; i < PETITIONS.length; i++) {
    const p = PETITIONS[i] as PetitionDef;
    if (p.id === id) return p;
  }
  return undefined;
}

// --- Effects and favor ------------------------------------------------------------------

function clampFavor(v: number): number {
  return v < 0 ? 0 : v > 100 ? 100 : v;
}

/**
 * Applies a petition option's, a promise's or a doom's `Effect`: stores never go below 0,
 * favor stays in 0..100, and a mood push becomes a `MoodMod` called `modId` (the folk
 * module turns that id into the label on the mood list, so pick one that reads well).
 */
export function applyEffect(w: World, e: Effect, modId: string): void {
  const t = w.town;
  if (e.food) t.food = Math.max(0, t.food + e.food);
  if (e.wood) t.wood = Math.max(0, t.wood + e.wood);
  if (e.silver) t.silver = Math.max(0, t.silver + e.silver);
  if (e.mood) {
    t.mods.push({ id: modId, amount: e.mood, seasonsLeft: e.moodSeasons ?? MOOD_SEASONS });
  }
  if (e.ceorls) t.favor.ceorls = clampFavor(t.favor.ceorls + e.ceorls);
  if (e.thegns) t.favor.thegns = clampFavor(t.favor.thegns + e.thegns);
  if (e.monks) t.favor.monks = clampFavor(t.favor.monks + e.monks);
}

/** Whether a faction's favor is high enough for its boon or low enough for its bane. */
export function favorState(w: World, f: FactionId): 'boon' | 'bane' | 'none' {
  const v = w.town.favor[f];
  return v >= FAVOR.boon ? 'boon' : v <= FAVOR.bane ? 'bane' : 'none';
}

// --- Petitions --------------------------------------------------------------------------

const eligible: PetitionDef[] = [];

/** This autumn's petition, or null if every one that could be asked has been. */
function choosePetition(w: World): PetitionDef | null {
  const asked = w.moot.asked;
  const offered = w.shire.buildings;
  let heard = 0;
  for (let i = 0; i < asked.length; i++) {
    const p = petitionById(asked[i] as string);
    if (p) heard |= 1 << FACTIONS.indexOf(p.faction);
  }
  eligible.length = 0;
  let fresh = 0;
  for (let i = 0; i < PETITIONS.length; i++) {
    const p = PETITIONS[i] as PetitionDef;
    if (asked.includes(p.id)) continue;
    if (w.cal.year < (p.fromYear ?? MOOT_RULES.fromYear)) continue;
    if (p.needsBuilding && !offered.includes(p.needsBuilding)) continue;
    eligible.push(p);
    if (!(heard & (1 << FACTIONS.indexOf(p.faction)))) fresh++;
  }
  if (eligible.length === 0) return null;
  // A faction that has not spoken this reign goes first.
  let n = w.rng.int(0, (fresh > 0 ? fresh : eligible.length) - 1);
  for (let i = 0; i < eligible.length; i++) {
    const p = eligible[i] as PetitionDef;
    if (fresh > 0 && heard & (1 << FACTIONS.indexOf(p.faction))) continue;
    if (n-- === 0) return p;
  }
  return null;
}

function raisePetition(w: World): void {
  if (w.moot.pending !== null) return;
  const p = choosePetition(w);
  if (!p) return;
  w.moot.pending = p.id;
  w.moot.pendingT = 0;
  w.moot.asked.push(p.id);
  w.events.emit('petitionRaised', { id: p.id, faction: p.faction });
  w.events.emit('sfx', { id: 'petition' });
}

function answerPetition(w: World, choice: 0 | 1): void {
  const id = w.moot.pending;
  if (id === null) return;
  w.moot.pending = null;
  w.moot.pendingT = 0;
  const p = petitionById(id);
  if (!p) return;
  const opt = p.options[choice === 0 ? 0 : 1];
  applyEffect(w, opt.effect, p.id);
  if (opt.promise) {
    w.moot.promises.push({
      petitionId: p.id,
      faction: p.faction,
      need: opt.promise.need,
      seasonsLeft: opt.promise.seasons,
      kept: opt.promise.kept,
      broken: opt.promise.broken,
      renown: OATH_RULES.petitionRenown,
      source: 'petition',
    });
  }
  w.events.emit('petitionAnswered', { id: p.id, faction: p.faction, choice });
}

// --- Promises ---------------------------------------------------------------------------

/** The best level among the living huscarls and hunters, 0 with none. */
function bestHeroLevel(w: World): number {
  let best = 0;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (h.active && h.kind !== 'fyrd' && h.level > best) best = h.level;
  }
  return best;
}

/**
 * Is a promise's need met? `needMet`, plus the two needs only oaths ask of it that it
 * does not know until the errands ticket teaches it (an unknown need reads as met there).
 */
export function promiseMet(w: World, need: Need): boolean {
  if (need.heroLevel !== undefined) return bestHeroLevel(w) >= need.heroLevel;
  if (need.kills !== undefined) return w.run.stats.kills >= need.kills;
  return needMet(w, need);
}

function judgeOath(w: World, p: ActivePromise, kept: boolean): void {
  const price = p.renown ?? 0;
  // Half a price can end in .5: the reeve is charged the whole number.
  const renown = kept ? price : -Math.round(price * OATH_RULES.brokenShare);
  w.run.oathRenown += renown;
  w.events.emit('oathJudged', {
    id: p.petitionId.slice(OATH_PREFIX.length),
    faction: p.faction,
    kept,
    renown,
  });
  if (kept) w.events.emit('sfx', { id: 'goal' });
  w.events.emit('chronicle', {
    text: fill(kept ? OATH_TEXT.kept : OATH_TEXT.broken, {
      need: needText(p.need),
      n: Math.abs(renown),
    }),
    tone: kept ? 'good' : 'bad',
  });
}

function judge(w: World, p: ActivePromise): void {
  const kept = promiseMet(w, p.need);
  applyEffect(w, kept ? p.kept : p.broken, kept ? KEPT_MOD : BROKEN_MOD);
  w.events.emit('promiseJudged', { id: p.petitionId, faction: p.faction, kept });
  if (p.source === 'oath') {
    judgeOath(w, p, kept);
    return;
  }
  if (kept) w.run.oathRenown += p.renown ?? 0;
  const lines = PROMISE_LINES[p.faction];
  // The day count picks the wording, so the line costs the sim's rng nothing.
  w.events.emit('chronicle', {
    text: variant(kept ? lines.kept : lines.broken, w.cal.dayCount + w.moot.asked.length),
    tone: kept ? 'good' : 'bad',
  });
}

function seasonTurn(w: World): void {
  const cd = w.moot.cooldown;
  for (let i = 0; i < DOOM_IDS.length; i++) {
    const id = DOOM_IDS[i] as DoomId;
    if (cd[id] > 0) cd[id]--;
  }
  const promises = w.moot.promises;
  // Oldest first, so two promises due the same season are judged in the order sworn.
  for (let i = 0; i < promises.length;) {
    const p = promises[i] as ActivePromise;
    if (--p.seasonsLeft > 0) {
      i++;
      continue;
    }
    promises.splice(i, 1);
    judge(w, p);
  }
}

/** The last Yule: whatever is still outstanding is judged on the town as it stands. */
function judgeAll(w: World): void {
  const promises = w.moot.promises;
  while (promises.length > 0) judge(w, promises.shift() as ActivePromise);
}

const TEXT_MAX = 34;

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function counted(n: number, name: string): string {
  const noun = name.toLowerCase();
  if (n === 1) return `${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}`;
  return `${n} ${noun}s`;
}

/** A need in a few words: "12 crofts", "a minster", "a hero of level 3", "30 foes slain". */
export function needText(need: Need): string {
  if (need.building) return counted(need.building.count, BUILDINGS[need.building.kind].name);
  if (need.houses) {
    return counted(need.houses.count, HOUSES.names[need.houses.level - 1] as string);
  }
  if (need.folk !== undefined) return `${need.folk} folk`;
  if (need.silver !== undefined) return `${need.silver} silver`;
  if (need.food !== undefined) return `${need.food} food`;
  if (need.heroes !== undefined) return need.heroes === 1 ? 'a hero' : `${need.heroes} heroes`;
  if (need.lairsCleared !== undefined) {
    return need.lairsCleared === 1 ? 'a lair cleared' : `${need.lairsCleared} lairs cleared`;
  }
  if (need.heroLevel !== undefined) return `a hero of level ${need.heroLevel}`;
  if (need.kills !== undefined) return `${need.kills} foes slain`;
  if (need.wood !== undefined) return `${need.wood} wood`;
  return 'a promise';
}

/**
 * An outstanding promise for the Charter sheet, at most 34 characters:
 * "Monks: a minster. 3 seasons left." (shortened to "… 3 left." when the need is long),
 * with the renown it banks when there is room: "Ceorls: 12 crofts. 3 left. +115".
 */
export function promiseText(p: ActivePromise): string {
  const n = Math.max(0, p.seasonsLeft);
  const head = `${capital(p.faction)}: ${needText(p.need)}.`;
  const full = `${head} ${n} season${n === 1 ? '' : 's'} left.`;
  const short = `${head} ${n} left.`;
  if (p.renown) {
    const gain = ` +${p.renown}`;
    if (full.length + gain.length <= TEXT_MAX) return full + gain;
    if (short.length + gain.length <= TEXT_MAX) return short + gain;
    // One character over: the full stop makes way.
    if (short.length + gain.length === TEXT_MAX + 1) return short.slice(0, -1) + gain;
  }
  if (full.length <= TEXT_MAX) return full;
  return short.length <= TEXT_MAX ? short : short.slice(0, TEXT_MAX);
}

// --- Oaths ------------------------------------------------------------------------------

/** Stores are asked for in round numbers. */
function roundUp(n: number, to: number): number {
  return Math.ceil(n / to) * to;
}

/** What `t` would ask of the town as it stands. */
export function oathNeed(w: World, t: OathTemplate): Need {
  switch (t.kind) {
    case 'folk':
      return { folk: w.town.folk + t.add };
    case 'crofts':
      return { houses: { level: 2, count: countHouses(w, 2) + t.add } };
    case 'longhouses':
      return { houses: { level: 3, count: countHouses(w, 3) + t.add } };
    case 'food':
      return { food: roundUp(w.town.food + t.add, OATH_RULES.roundTo) };
    case 'silver':
      return { silver: roundUp(w.town.silver + t.add, OATH_RULES.roundTo) };
    case 'heroLevel':
      return { heroLevel: Math.min(t.max ?? 3, bestHeroLevel(w) + t.add) };
    case 'lairs':
      return { lairsCleared: w.lairsCleared + t.add };
    case 'kills':
      return { kills: w.run.stats.kills + t.add };
    case 'towers':
      return { building: { kind: 'tower', count: countBuildings(w, 'tower') + t.add } };
    case 'runestones':
      return { building: { kind: 'runestone', count: countBuildings(w, 'runestone') + t.add } };
    case 'minster':
      return { building: { kind: 'minster', count: t.add } };
  }
}

function standingLairs(w: World): number {
  let n = 0;
  for (let i = 0; i < w.lairs.length; i++) if (!(w.lairs[i] as Lair).cleared) n++;
  return n;
}

/**
 * Can `t` be offered now? Its building is in the drawer, it can still be done (a lair
 * stands, a hero can still rise), it isn't done already and it isn't already sworn.
 */
export function oathValid(w: World, t: OathTemplate): boolean {
  if (t.needs) {
    let on = false;
    for (let i = 0; i < t.needs.length; i++) {
      if (w.offered.includes(t.needs[i] as (typeof t.needs)[number])) on = true;
    }
    if (!on) return false;
  }
  if (t.kind === 'lairs' && standingLairs(w) < t.add) return false;
  const promises = w.moot.promises;
  for (let i = 0; i < promises.length; i++) {
    if ((promises[i] as ActivePromise).petitionId === OATH_PREFIX + t.id) return false;
  }
  return !promiseMet(w, oathNeed(w, t));
}

/** A template's price this year: dearer every year, and a quarter more with the Ledger. */
export function oathPrice(w: World, t: OathTemplate): number {
  const to = OATH_RULES.roundTo;
  const base = Math.round((t.renown * (1 + OATH_RULES.perYear * (w.cal.year - 1))) / to) * to;
  if (!w.perks.ledger) return base;
  // Rounded again, so a price is never a half.
  return Math.round((base * HEIRLOOM_RULES.ledgerMul) / to) * to;
}

/** Seasons from now to the last Yule, this one included. */
function seasonsToYule(w: World): number {
  return reignYears(w.shire) * 4 - ((w.cal.year - 1) * 4 + w.cal.season);
}

/** `seasons` from now, cut to the last Yule. */
export function oathSeasons(w: World, seasons: number): number {
  return Math.min(seasons, seasonsToYule(w));
}

/** When an oath with `seasonsLeft` is judged: "by spring, year 4", "by the last Yule". */
export function deadlineText(w: World, seasonsLeft: number): string {
  if (seasonsLeft >= seasonsToYule(w)) return OATH_TEXT.lastYule;
  const at = (w.cal.year - 1) * 4 + w.cal.season + Math.max(0, seasonsLeft);
  return fill(OATH_TEXT.deadline, {
    season: OATH_TEXT.seasons[at % 4] as string,
    year: Math.floor(at / 4) + 1,
  });
}

/** The price as the card and the Charter show it: "+120 RENOWN". */
export function priceText(renown: number): string {
  return fill(OATH_TEXT.price, { n: renown });
}

const valid: OathTemplate[] = [];

/**
 * This spring's offers: one valid template per faction, by `w.rng`. A faction with
 * nothing to ask is left out, so there may be fewer than three, or none.
 */
export function makeOffers(w: World): OathOffer[] {
  const offers: OathOffer[] = [];
  for (let f = 0; f < FACTIONS.length; f++) {
    const faction = FACTIONS[f] as FactionId;
    const all = OATHS[faction];
    valid.length = 0;
    for (let i = 0; i < all.length; i++) {
      const t = all[i] as OathTemplate;
      if (oathValid(w, t)) valid.push(t);
    }
    if (valid.length === 0) continue;
    const t = valid[w.rng.int(0, valid.length - 1)] as OathTemplate;
    offers.push({
      id: t.id,
      faction,
      need: oathNeed(w, t),
      seasons: oathSeasons(w, t.seasons),
      renown: oathPrice(w, t),
    });
  }
  return offers;
}

/** Is this a day the spring moot may sit? */
function sittingDay(w: World): boolean {
  const cal = w.cal;
  if (cal.season !== SPRING || cal.day !== OATH_RULES.day) return false;
  if (cal.year < (w.shire.oathsFrom ?? OATH_RULES.fromYear)) return false;
  // Never in the last year: there would be no time to keep anything.
  return cal.year < reignYears(w.shire);
}

function raiseOaths(w: World): void {
  const moot = w.moot;
  if (moot.oathOffer !== null || moot.promises.length >= OATH_RULES.max) return;
  const offers = makeOffers(w);
  if (offers.length === 0) return;
  moot.oathOffer = offers;
  moot.oathT = 0;
  w.events.emit('oathsOffered', { count: offers.length });
  w.events.emit('sfx', { id: 'petition' });
}

/** `choice` is an index into the offers; anything else (-1) swears none. */
function swearOath(w: World, choice: number): void {
  const offers = w.moot.oathOffer;
  if (offers === null) return;
  w.moot.oathOffer = null;
  w.moot.oathT = 0;
  const o = offers[choice];
  if (!o) {
    w.events.emit('oathSworn', { id: '', faction: null, renown: 0 });
    w.events.emit('chronicle', { text: OATH_TEXT.swornNone, tone: 'plain' });
    return;
  }
  w.moot.promises.push({
    petitionId: OATH_PREFIX + o.id,
    faction: o.faction,
    need: o.need,
    seasonsLeft: o.seasons,
    kept: { [o.faction]: OATH_RULES.keptFavor },
    broken: { [o.faction]: -OATH_RULES.brokenFavor },
    renown: o.renown,
    source: 'oath',
  });
  w.run.stats.oaths++;
  w.events.emit('oathSworn', { id: o.id, faction: o.faction, renown: o.renown });
  w.events.emit('chronicle', {
    text: fill(OATH_TEXT.sworn, { need: needText(o.need), when: deadlineText(w, o.seasons) }),
    tone: 'plain',
  });
}

// --- Dooms ------------------------------------------------------------------------------

function proclaim(w: World, id: DoomId): void {
  const reason = canDoom(w, id);
  if (reason) {
    w.events.emit('commandRejected', { reason, tx: -1, ty: -1 });
    w.events.emit('sfx', { id: 'reject' });
    return;
  }
  const def = DOOMS[id];
  const t = w.town;
  t.food = Math.max(0, t.food - (def.food ?? 0));
  t.silver = Math.max(0, t.silver - doomSilver(w, id));
  // The tithe is reckoned before the doom's own favor shift can change what it pays.
  const tithe = id === 'tithe' ? DOOM_RULES.titheTimes * titheNow(w) : 0;
  // The mod's id is what the Charter sheet's mood list calls it.
  applyEffect(w, def.effect, id === 'tithe' ? 'double_tithe' : id);
  w.moot.cooldown[id] = def.cooldown;
  w.run.stats.dooms++;
  if (id === 'fyrd') w.moot.fyrdT = DOOM_RULES.fyrdSeconds;
  w.events.emit('doomProclaimed', { id });
  w.events.emit('sfx', { id: 'doom' });
  if (tithe > 0) {
    t.silver += tithe;
    w.events.emit('tithePaid', { silver: tithe });
  }
}

// --- The system -------------------------------------------------------------------------

const mootSystem: System = {
  name: 'moot',
  whileFrozen: true,
  update(w, dt) {
    const moot = w.moot;
    if (moot.pending !== null) {
      // Frozen: the reign waits for the answer. Headless runs get the "no" after a while.
      moot.pendingT += dt;
      if (moot.pendingT >= MOOT_RULES.autoAnswerSeconds) answerPetition(w, 1);
      return;
    }
    if (moot.oathOffer !== null) {
      // Frozen like a petition. Headless runs swear nothing after a while.
      moot.oathT += dt;
      if (moot.oathT >= MOOT_RULES.autoAnswerSeconds) swearOath(w, -1);
      return;
    }
    if (moot.fyrdT > 0) {
      moot.fyrdT = Math.max(0, moot.fyrdT - dt);
      // Back to work at once, not at the next dawn.
      if (moot.fyrdT === 0) staffTown(w);
    }
    // Acted on here rather than in the listeners, so the folk system (earlier in the
    // order) has already paid the season's tithe and aged the mood mods.
    const st = stateOf(w);
    while (st.turns > 0) {
      st.turns--;
      seasonTurn(w);
    }
    if (st.petitionDue) {
      st.petitionDue = false;
      raisePetition(w);
    }
    if (st.oathsDue) {
      st.oathsDue = false;
      // One thing at a time before the moot: a petition raised this tick has the floor.
      if (moot.pending === null) raiseOaths(w);
    }
    // The last Yule. The rules system runs after this one and ends the reign on this same
    // tick, so what is kept here is in the final recount.
    if (moot.promises.length > 0 && w.phase === 'play' && w.run.time >= reignSeconds(w)) {
      judgeAll(w);
    }
  },
};

export const mootModule: GameModule = {
  name: 'moot',
  init(w) {
    const st = stateOf(w);
    onCommand(w, 'petition', (world, cmd) => answerPetition(world, cmd.choice));
    onCommand(w, 'oath', (world, cmd) => swearOath(world, cmd.choice));
    onCommand(w, 'doom', (world, cmd) => proclaim(world, cmd.id));
    w.events.on('seasonChanged', () => {
      if (st.begun) st.turns++;
      else st.begun = true;
    });
    w.events.on('dayPassed', (e) => {
      if (e.season === AUTUMN && e.day === MOOT_RULES.day && e.year >= MOOT_RULES.fromYear) {
        st.petitionDue = true;
      }
      if (sittingDay(w)) st.oathsDue = true;
    });
  },
  systems: [mootSystem],
};

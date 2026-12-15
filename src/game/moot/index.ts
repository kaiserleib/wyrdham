// The moot: one petition each autumn, promises judged when their seasons run out, the
// four dooms, and faction favor. Rules: docs/design.md → "The moot". Every number is in
// content/moot.ts and content/economy.ts (FAVOR).
import { BUILDINGS } from '../../content/buildings';
import { FAVOR, HOUSES } from '../../content/economy';
import { PROMISE_LINES, variant } from '../../content/lines';
import { DOOM_RULES, DOOMS, MOOT_RULES, PETITIONS, type PetitionDef } from '../../content/moot';
import { SHIRES } from '../../content/shires';
import { onCommand } from '../../sim/commands';
import { canDoom, doomSilver, needMet } from '../../sim/queries';
import {
  DOOM_IDS,
  FACTIONS,
  type ActivePromise,
  type DoomId,
  type Effect,
  type FactionId,
  type Need,
} from '../../sim/types';
import type { System, World } from '../../sim/world';
import { titheNow } from '../folk';
import type { GameModule } from '../module';
import { staffTown } from '../works';

const AUTUMN = 2;
/** A mood push from an `Effect` lasts this many seasons unless it says otherwise. */
const MOOD_SEASONS = 4;
/** Mood mod ids for a judged promise: the folk module shows them as "Promise kept/broken". */
const KEPT_MOD = 'promise_kept';
const BROKEN_MOD = 'promise_broken';

interface MootState {
  /** Season turns and petition days announced by the calendar and not yet acted on. */
  turns: number;
  petitionDue: boolean;
  /** The first `seasonChanged` only opens the reign: nothing is a season older yet. */
  begun: boolean;
}

const states = new WeakMap<World, MootState>();

function stateOf(w: World): MootState {
  let st = states.get(w);
  if (!st) {
    st = { turns: 0, petitionDue: false, begun: false };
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
  const offered = SHIRES[w.run.shire].buildings;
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
    });
  }
  w.events.emit('petitionAnswered', { id: p.id, faction: p.faction, choice });
}

// --- Promises ---------------------------------------------------------------------------

function judge(w: World, p: ActivePromise): void {
  const kept = needMet(w, p.need);
  applyEffect(w, kept ? p.kept : p.broken, kept ? KEPT_MOD : BROKEN_MOD);
  w.events.emit('promiseJudged', { id: p.petitionId, faction: p.faction, kept });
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

const TEXT_MAX = 34;

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function counted(n: number, name: string): string {
  const noun = name.toLowerCase();
  if (n === 1) return `${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}`;
  return `${n} ${noun}s`;
}

function needText(need: Need): string {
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
  return 'a promise';
}

/**
 * An outstanding promise for the Charter sheet, at most 34 characters:
 * "Monks: a minster. 3 seasons left." (shortened to "… 3 left." when the need is long).
 */
export function promiseText(p: ActivePromise): string {
  const n = Math.max(0, p.seasonsLeft);
  const head = `${capital(p.faction)}: ${needText(p.need)}.`;
  const full = `${head} ${n} season${n === 1 ? '' : 's'} left.`;
  if (full.length <= TEXT_MAX) return full;
  const short = `${head} ${n} left.`;
  return short.length <= TEXT_MAX ? short : short.slice(0, TEXT_MAX);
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
  },
};

export const mootModule: GameModule = {
  name: 'moot',
  init(w) {
    const st = stateOf(w);
    onCommand(w, 'petition', (world, cmd) => answerPetition(world, cmd.choice));
    onCommand(w, 'doom', (world, cmd) => proclaim(world, cmd.id));
    w.events.on('seasonChanged', () => {
      if (st.begun) st.turns++;
      else st.begun = true;
    });
    w.events.on('dayPassed', (e) => {
      if (e.season === AUTUMN && e.day === MOOT_RULES.day && e.year >= MOOT_RULES.fromYear) {
        st.petitionDue = true;
      }
    });
  },
  systems: [mootSystem],
};

// The rest of the in-reign interface: the Dooms, Charter, petition, oath and errand sheets, the bounty
// and hero cards, the chronicle strip with the errand in hand and old Wuffa's counsel. Presentation only: it
// reads the world and changes it by `issue()`.
import type { Renderer } from '../../gfx/renderer';
import { findFoe, findHero } from '../../sim/combat';
import type { DrawLayer, System, World } from '../../sim/world';
import type { Sheet } from '../../ui';
import { currentErrand } from '../errands';
import type { GameModule } from '../module';
import { playUi } from '../playui';
import { pickAt } from '../townview';
import { viewOf } from '../view';
import { createBountyCard, createHeroCard, type BountyCard, type HeroCard } from './cards';
import { createCharterSheet, type CharterSheet } from './charter';
import { createChronicler, flushChronicle, type Chronicler } from './chronicle';
import { counselLines } from './counsel';
import { createDoomsSheet, type DoomsSheet } from './dooms';
import { createErrandSheet, type ErrandSheet } from './errand';
import { createOathSheet, type OathSheet } from './oath';
import { createPetitionSheet, petitionById, type PetitionSheet } from './petition';
import {
  createStrip,
  dropHints,
  drawStrip,
  pushLine,
  STRIP_H,
  STRIP_Y,
  tickStrip,
  type Strip,
} from './strip';

export { BOUNTY_ID, HERO_ID, POST_ID, CLEARED_LINE, FULL_LINE, NO_HERO_LINE } from './cards';
export { BEGIN_ID, CHARTER_ID, MOOD_SHOWN, PROMISES_SHOWN } from './charter';
export { FYRD_NAME, PARTY_GAP, plainName, REPEAT } from './chronicle';
export { COUNSEL_W, counselLines, HINT_PREFIX } from './counsel';
export { DOOMS_ID } from './dooms';
export { effectLines, effectParts, effectSummary } from './effects';
export {
  ERRAND_ID,
  ERRAND_OK_ID,
  ERRAND_TEXT,
  errandReward,
  errandUnlocks,
  SAY_W,
  wrapPx,
} from './errand';
export { CARD_H, OATH_BTN, OATH_ID, OATH_NONE_ID, oathCard, type OathCard } from './oath';
export { NO_ID, PETITION_ID, SUMMARY_W, YES_ID } from './petition';
export {
  HINT_SECONDS,
  MIN_SECONDS,
  QUEUE_MAX,
  SHOW_SECONDS,
  STRIP_TEXT_W,
  createStrip,
  dropHints,
  drawStrip,
  hintShowing,
  pushLine,
  tickStrip,
  type Strip,
  type StripLine,
  type Tone,
} from './strip';

export interface SheetSet {
  dooms: DoomsSheet;
  charter: CharterSheet;
  petition: PetitionSheet;
  oath: OathSheet;
  errand: ErrandSheet;
  bounty: BountyCard;
  hero: HeroCard;
}

interface SheetsState extends SheetSet {
  strip: Strip;
  chronicler: Chronicler;
  /** An errand has started and its sheet has not been shown yet. */
  errandDue: boolean;
  /** False in a reign entered part-way: nothing opens over a town already running. */
  errandSheets: boolean;
}

const states = new WeakMap<World, SheetsState>();

function stateOf(w: World): SheetsState | undefined {
  return states.get(w);
}

/** Opens a sheet that is not about a plot: nothing stays selected under it. */
function openPlain(w: World, sheet: Sheet): void {
  const view = viewOf(w);
  view.selected = -1;
  view.preview = null;
  playUi.openSheet(w, sheet);
}

/** DOOMS / CHARTER on the bar: opens the sheet, or closes it if it is the one showing. */
function toggle(w: World, sheet: Sheet, refresh: () => void): void {
  if (playUi.host(w).current === sheet) {
    playUi.closeSheet(w);
    return;
  }
  refresh();
  openPlain(w, sheet);
}

function openDooms(w: World): void {
  const st = stateOf(w);
  if (st) toggle(w, st.dooms.sheet, st.dooms.refresh);
}

function openCharter(w: World): void {
  const st = stateOf(w);
  if (st) toggle(w, st.charter.sheet, () => st.charter.refresh(false));
}

/** A tap on the map: a foe or a hero under the finger first, then a lair on the plot. */
function onPlot(w: World, tile: number, x: number, y: number): boolean {
  const st = stateOf(w);
  if (!st) return false;
  const hit = pickAt(w, x, y);
  if (hit) {
    if (hit.type === 'foe') {
      const f = findFoe(w, hit.id);
      if (!f) return false;
      st.bounty.showFoe(f);
      playUi.openSheet(w, st.bounty.sheet);
    } else {
      const h = findHero(w, hit.id);
      if (!h) return false;
      st.hero.show(h);
      playUi.openSheet(w, st.hero.sheet);
    }
    return true;
  }
  const lair = w.map.lair[tile];
  if (!lair) return false;
  st.bounty.showLair(lair);
  playUi.openSheet(w, st.bounty.sheet);
  return true;
}

// The play UI keeps one set of hooks for every world: plug in once.
let plugged = false;

function plug(): void {
  if (plugged) return;
  plugged = true;
  playUi.registerBarAction('dooms', openDooms);
  playUi.registerBarAction('charter', openCharter);
  playUi.registerPlotHandler(onPlot);
}

function init(w: World): void {
  plug();
  const close = (): void => playUi.closeSheet(w);
  const st: SheetsState = {
    dooms: createDoomsSheet(w, close),
    charter: createCharterSheet(w, close),
    petition: createPetitionSheet(w, close),
    oath: createOathSheet(w, close),
    errand: createErrandSheet(close),
    bounty: createBountyCard(w),
    hero: createHeroCard(),
    strip: createStrip(),
    chronicler: createChronicler(w),
    errandDue: false,
    errandSheets: true,
  };
  states.set(w, st);

  w.events.on('chronicle', (e) => pushLine(st.strip, e.text, e.tone));
  // Old Wuffa says a word as each errand starts, and stops when it is done.
  w.events.on('errandStarted', () => {
    st.errandDue = true;
    const say = currentErrand(w)?.say;
    if (!say) return;
    const lines = counselLines(say);
    for (let i = 0; i < lines.length; i++) pushLine(st.strip, lines[i] as string, 'plain', true);
  });
  w.events.on('errandDone', () => dropHints(st.strip));
  // The charter is read before the reign begins. A reign entered part-way (`?t=`, the
  // store shots and the ad capture) is already running: nothing opens over it.
  w.events.on('runStarted', (e) => {
    if (e.time > 0) {
      st.errandDue = false;
      st.errandSheets = false;
      // The skipped years' lines are old news: keep only the latest.
      const last = st.strip.queue.pop();
      st.strip.queue.length = 0;
      if (last) {
        st.strip.cur = last;
        st.strip.age = 0;
      }
      return;
    }
    st.charter.refresh(true);
    openPlain(w, st.charter.sheet);
  });
  w.events.on('petitionRaised', (e) => {
    const def = petitionById(e.id);
    if (!def) return;
    st.petition.show(def);
    openPlain(w, st.petition.sheet);
  });
  // Answered some other way (the headless safety, a bot): the sheet has nothing left to ask.
  w.events.on('petitionAnswered', () => {
    if (playUi.host(w).current === st.petition.sheet) playUi.closeSheet(w);
  });
  w.events.on('oathsOffered', () => {
    st.oath.show(w.moot.oathOffer ?? []);
    openPlain(w, st.oath.sheet);
  });
  w.events.on('oathSworn', () => {
    if (playUi.host(w).current === st.oath.sheet) playUi.closeSheet(w);
  });
}

/**
 * Runs with the sim, so the strip's clock stops with the reign (a sheet, a pause).
 * At 2x two ticks share a frame: the strip keeps the clock on the wall.
 */
const sheetsSystem: System = {
  name: 'sheets',
  update(w, dt) {
    const st = stateOf(w);
    if (!st) return;
    flushChronicle(w, st.chronicler);
    tickStrip(st.strip, dt / playUi.speed(w));
    // The errand's own sheet, once nothing else is open (a petition raised on the same
    // tick goes first). An errand done before it could be shown needs no telling.
    if (st.errandDue && !playUi.modal(w)) {
      st.errandDue = false;
      const errand = currentErrand(w);
      if (errand && st.errandSheets && w.phase === 'play') {
        st.errand.show(errand);
        openPlain(w, st.errand.sheet);
      }
    }
  },
};

/** z 105: over the play UI's vellum band, and hidden while a sheet covers it. */
const chronicleLayer: DrawLayer = {
  name: 'chronicle',
  z: 105,
  draw(w: World, r: Renderer) {
    const st = stateOf(w);
    if (!st) return;
    const errand = st.strip.cur || w.phase !== 'play' ? null : currentErrand(w);
    if (!st.strip.cur && !errand) return;
    if (playUi.host(w).top < r.offsetY + STRIP_Y + STRIP_H) return;
    const sx = r.shakeX;
    const sy = r.shakeY;
    r.shakeX = 0;
    r.shakeY = 0;
    drawStrip(r, st.strip, errand ? errand.text : null);
    r.shakeX = sx;
    r.shakeY = sy;
  },
};

/** The strip of a world (tests, the gallery). */
export function stripOf(w: World): Strip | null {
  return stateOf(w)?.strip ?? null;
}

/** The sheets of a world, to open with sample data (tests, the gallery). */
export function sheetsOf(w: World): SheetSet | null {
  return stateOf(w) ?? null;
}

export const sheetsModule: GameModule = {
  name: 'sheets',
  init,
  systems: [sheetsSystem],
  layers: [chronicleLayer],
};

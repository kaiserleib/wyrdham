// The Charter sheet: what the king asked for, how the reign stands, and who is pleased.
// It opens by itself once at the start of a reign, with a BEGIN button under it.
import { FAVOR } from '../../content/economy';
import { SHIRES } from '../../content/shires';
import { measure } from '../../gfx/font';
import { GOLDLEAF, INK, MADDER, WOAD } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { torcFor } from '../../meta';
import { FACTIONS, type FactionId } from '../../sim/types';
import type { World } from '../../sim/world';
import { kit, SHEET_MAX_H, type Sheet, type SheetButton } from '../../ui';
import { moodParts } from '../folk';
import { favorState, promiseText } from '../moot';
import { summary } from '../rules';

export const CHARTER_ID = 'charter';
export const BEGIN_ID = 'begin';
/** Promises listed before the rest become "+N more". */
export const PROMISES_SHOWN = 2;
/** Mood parts listed (two to a row) before the rest become "+N more". */
export const MOOD_SHOWN = 8;

const X = 12;
const RIGHT = 228;
const GOAL_H = 11;
const FAVOR_H = 12;
const LINE_H = 10;
const BAR_X = 74;
const BAR_W = 104;
const COL_W = 108;
const BEGIN_H = 32;

const TORC_NAMES = ['NO TORC YET', 'BRONZE NOW', 'SILVER NOW', 'GOLD NOW'] as const;
const FACTION_NAMES: Readonly<Record<FactionId, string>> = {
  ceorls: 'CEORLS',
  thegns: 'THEGNS',
  monks: 'MONKS',
};
const FACTION_ICONS: Readonly<Record<FactionId, string>> = {
  ceorls: 'icon_ceorls',
  thegns: 'icon_thegns',
  monks: 'icon_monks',
};

interface Cell {
  label: string;
  amount: string;
  good: boolean;
}

export interface CharterSheet {
  sheet: Sheet;
  /** Reads the reign. `begin` adds the BEGIN button (the sheet that opens the reign). */
  refresh(begin: boolean): void;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

export function createCharterSheet(w: World, close: () => void): CharterSheet {
  const begin: SheetButton = {
    id: BEGIN_ID,
    x: X,
    y: 0,
    w: RIGHT - X,
    h: BEGIN_H,
    label: 'BEGIN THE REIGN',
    state: 'primary',
  };
  const withBegin = [begin];
  const none: SheetButton[] = [];

  let title = '';
  let goals: { text: string; met: boolean }[] = [];
  let renown = '';
  let torc = 0;
  let torcIcon = 'icon_torc_0';
  let gold = '';
  let mood = '';
  let cells: Cell[] = [];
  let promises: string[] = [];
  // Where each block starts, relative to the sheet's top.
  let yRenown = 0;
  let yFavor = 0;
  let yMood = 0;
  let yPromises = 0;

  function refresh(showBegin: boolean): void {
    const s = summary(w);
    const def = SHIRES[s.shire];
    title = def.name.toUpperCase();
    goals = s.goals;
    renown = `RENOWN ${s.renown}`;
    // The torc if the last Yule came now with the hall standing.
    torc = torcFor(true, s.goalsMet, s.goals.length, s.renown, s.goldRenown);
    torcIcon = `icon_torc_${torc}`;
    gold = torc === 2 ? `GOLD AT ${s.goldRenown}` : '';

    const t = w.town;
    const now = Math.round(t.mood);
    const to = Math.round(t.moodTarget);
    mood =
      now === to
        ? `MOOD ${now}, STEADY`
        : `MOOD ${now}, ${to > now ? 'RISING' : 'SINKING'} TO ${to}`;
    cells = [];
    const parts = moodParts(w);
    for (const p of parts) {
      const n = Math.round(p.amount);
      if (n !== 0) cells.push({ label: p.label, amount: signed(n), good: n > 0 });
    }
    // The BEGIN button needs the room of two rows and a promise (there are none at a real start).
    const moodMax = showBegin ? MOOD_SHOWN - 4 : MOOD_SHOWN;
    const promiseMax = showBegin ? PROMISES_SHOWN - 1 : PROMISES_SHOWN;
    if (cells.length > moodMax) {
      const more = cells.length - (moodMax - 1);
      cells.length = moodMax - 1;
      cells.push({ label: `+${more} more`, amount: '', good: true });
    }

    const sworn = w.moot.promises;
    promises = [];
    for (let i = 0; i < sworn.length && i < promiseMax; i++) {
      promises.push(promiseText(sworn[i]!));
    }
    if (sworn.length > promiseMax) promises.push(`+${sworn.length - promiseMax} more`);

    let y = 21 + goals.length * GOAL_H + 2;
    yRenown = y;
    y += 14;
    yFavor = y + 3;
    y = yFavor + FACTIONS.length * FAVOR_H + 2;
    yMood = y + 3;
    y = yMood + LINE_H + Math.ceil(cells.length / 2) * LINE_H;
    yPromises = y + 2;
    y = yPromises + promises.length * LINE_H;
    if (showBegin) {
      begin.y = y + 4;
      y = begin.y + BEGIN_H;
    }
    sheet.buttons = showBegin ? withBegin : none;
    sheet.height = Math.min(SHEET_MAX_H, y + 8);
  }

  function draw(r: Renderer, top: number): void {
    kit.text(r, title, X, top + 8);
    kit.text(r, "THE KING'S CHARTER", X + measure(title) + 8, top + 8, kit.INK_SOFT);
    for (let i = 0; i < goals.length; i++) {
      const g = goals[i]!;
      const y = top + 21 + i * GOAL_H;
      kit.icon(r, g.met ? 'icon_tick' : 'icon_cross', X, y - 1);
      kit.text(r, g.text, X + 12, y, g.met ? kit.GREEN_TEXT : kit.INK_TEXT);
    }

    let y = top + yRenown;
    kit.text(r, renown, X, y + 1);
    const name = gold || (TORC_NAMES[torc] as string);
    kit.text(r, name, RIGHT, y + 1, torc > 0 ? kit.GOLD_TEXT : kit.INK_SOFT, 'right');
    kit.icon(r, torcIcon, RIGHT - measure(name) - 18, y - 1);
    kit.rule(r, X, y + 13, RIGHT - X);

    for (let i = 0; i < FACTIONS.length; i++) {
      const f = FACTIONS[i] as FactionId;
      const state = favorState(w, f);
      y = top + yFavor + i * FAVOR_H;
      kit.icon(r, FACTION_ICONS[f], X, y - 2);
      kit.text(r, FACTION_NAMES[f], X + 14, y);
      const color = state === 'boon' ? GOLDLEAF.base : state === 'bane' ? MADDER.base : WOAD.base;
      kit.bar(r, BAR_X, y, BAR_W, 7, w.town.favor[f] / 100, color);
      // Where the bane ends and the boon begins.
      const inner = BAR_W - 2;
      r.rect(BAR_X + 1 + Math.round((inner * FAVOR.bane) / 100), y - 1, 1, 9, INK);
      r.rect(BAR_X + 1 + Math.round((inner * FAVOR.boon) / 100), y - 1, 1, 9, INK);
      if (state === 'boon') kit.text(r, 'BOON', BAR_X + BAR_W + 6, y, kit.GOLD_TEXT);
      else if (state === 'bane') kit.text(r, 'BANE', BAR_X + BAR_W + 6, y, kit.RED_TEXT);
    }
    kit.rule(r, X, top + yMood - 3, RIGHT - X);

    y = top + yMood;
    kit.text(r, mood, X, y);
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]!;
      const cx = X + (i % 2) * COL_W;
      const cy = y + LINE_H + Math.floor(i / 2) * LINE_H;
      kit.text(r, c.label, cx, cy, kit.INK_SOFT);
      if (c.amount) {
        kit.text(r, c.amount, cx + COL_W - 12, cy, c.good ? kit.GREEN_TEXT : kit.RED_TEXT, 'right');
      }
    }
    for (let i = 0; i < promises.length; i++) {
      kit.text(r, promises[i]!, X, top + yPromises + i * LINE_H, kit.BLUE_TEXT);
    }
  }

  const sheet: Sheet = {
    id: CHARTER_ID,
    height: 120,
    buttons: none,
    draw,
    onButton(id) {
      if (id === BEGIN_ID) close();
    },
  };
  return { sheet, refresh };
}

// The Charter sheet: what the king asked for, how the reign stands, and who is pleased.
// It opens by itself once at the start of a reign, with a BEGIN button under it.
import { FAVOR } from '../../content/economy';
import { FAVOR_RULES } from '../../content/factions';
import { measure } from '../../gfx/font';
import { GOLDLEAF, INK, MADDER, WOAD } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { torcFor } from '../../meta';
import { FACTIONS, type FactionId } from '../../sim/types';
import type { World } from '../../sim/world';
import { kit, SHEET_MAX_H, type Sheet, type SheetButton } from '../../ui';
import { currentErrand } from '../errands';
import { lozenge, SAY_W, wrapPx } from './errand';
import { favorTier, wantsNow, type WantNow } from '../favor';
import { moodParts } from '../folk';
import { promiseText } from '../moot';
import { summary } from '../rules';

export const CHARTER_ID = 'charter';
export const BEGIN_ID = 'begin';
/** Promises listed before the rest become "+N more". */
export const PROMISES_SHOWN = 2;
/** Mood parts listed (two to a row) before the rest become "+N more". */
export const MOOD_SHOWN = 8;

const X = 12;
const RIGHT = 228;
const GOAL_H = 10;
const ERRAND_H = 10;
/** Wuffa's words under the errand: a line each. */
const SAY_H = 9;
/** A faction: its bar, then its three wants under it. */
const FAVOR_H = 18;
const WANTS_DY = 9;
const WANT_X = X + 14;
const WANT_W = 68;
const LINE_H = 9;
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
const TIER_NAMES = { bane: 'BANE', none: '', boon: 'BOON', devoted: 'DEVOTED' } as const;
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
  let errand = '';
  let say: string[] = [];
  let yGoals = 0;
  let wants: WantNow[][] = [];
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
    const def = w.shire;
    title = def.name.toUpperCase();
    const active = currentErrand(w);
    errand = active?.text ?? '';
    say = active?.say ? wrapPx(active.say, SAY_W) : [];
    wants = FACTIONS.map((f) => wantsNow(w, f));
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
    const sworn = w.moot.promises;

    yGoals = 21 + (errand ? ERRAND_H + say.length * SAY_H + (say.length > 0 ? 3 : 0) : 0);
    let y = yGoals + goals.length * GOAL_H + 2;
    yRenown = y;
    y += 12;
    yFavor = y + 3;
    y = yFavor + FACTIONS.length * FAVOR_H + 2;
    yMood = y + 3;
    y = yMood + LINE_H;

    // Mood rows and promise lines share what is left of the sheet; the longer list gives way
    // first, and what is cut becomes "+N more".
    const fixed = y + 2 + 8 + (showBegin ? 4 + BEGIN_H : 0);
    const room = Math.max(1, Math.floor((SHEET_MAX_H - fixed) / LINE_H));
    let moodRows = Math.min(Math.ceil(cells.length / 2), MOOD_SHOWN / 2);
    let promiseRows = Math.min(sworn.length, PROMISES_SHOWN + 1);
    while (moodRows + promiseRows > room) {
      if (moodRows > promiseRows && moodRows > 1) moodRows--;
      else if (promiseRows > 0) promiseRows--;
      else moodRows--;
    }
    if (cells.length > moodRows * 2) {
      const kept = Math.max(0, moodRows * 2 - 1);
      const more = cells.length - kept;
      cells.length = kept;
      if (moodRows > 0) cells.push({ label: `+${more} more`, amount: '', good: true });
    }
    promises = [];
    const whole = sworn.length <= promiseRows ? sworn.length : Math.max(0, promiseRows - 1);
    for (let i = 0; i < whole; i++) promises.push(promiseText(sworn[i]!));
    if (sworn.length > whole && promiseRows > 0) promises.push(`+${sworn.length - whole} more`);

    y += Math.ceil(cells.length / 2) * LINE_H;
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
    if (errand) {
      const ey = top + 19;
      lozenge(r, X, ey);
      kit.text(r, errand, X + 8, ey - 1, kit.GOLD_TEXT);
      for (let i = 0; i < say.length; i++) {
        kit.text(r, say[i] as string, X + 8, ey - 1 + ERRAND_H + i * SAY_H, kit.INK_SOFT);
      }
    }
    for (let i = 0; i < goals.length; i++) {
      const g = goals[i]!;
      const y = top + yGoals + i * GOAL_H;
      kit.icon(r, g.met ? 'icon_tick' : 'icon_cross', X, y - 1);
      kit.text(r, g.text, X + 12, y, g.met ? kit.GREEN_TEXT : kit.INK_TEXT);
    }

    let y = top + yRenown;
    kit.text(r, renown, X, y + 1);
    const name = gold || (TORC_NAMES[torc] as string);
    kit.text(r, name, RIGHT, y + 1, torc > 0 ? kit.GOLD_TEXT : kit.INK_SOFT, 'right');
    kit.icon(r, torcIcon, RIGHT - measure(name) - 18, y - 1);
    kit.rule(r, X, y + 11, RIGHT - X);

    for (let i = 0; i < FACTIONS.length; i++) {
      const f = FACTIONS[i] as FactionId;
      const tier = favorTier(w, f);
      const high = tier === 'boon' || tier === 'devoted';
      y = top + yFavor + i * FAVOR_H;
      kit.icon(r, FACTION_ICONS[f], X, y - 2);
      kit.text(r, FACTION_NAMES[f], X + 14, y);
      const color = high ? GOLDLEAF.base : tier === 'bane' ? MADDER.base : WOAD.base;
      kit.bar(r, BAR_X, y, BAR_W, 7, w.town.favor[f] / 100, color);
      // Where the bane ends, the boon begins and devotion begins.
      const inner = BAR_W - 2;
      r.rect(BAR_X + 1 + Math.round((inner * FAVOR.bane) / 100), y - 1, 1, 9, INK);
      r.rect(BAR_X + 1 + Math.round((inner * FAVOR.boon) / 100), y - 1, 1, 9, INK);
      r.rect(BAR_X + 1 + Math.round((inner * FAVOR_RULES.devoted) / 100), y - 1, 1, 9, INK);
      if (tier !== 'none') {
        kit.text(r, TIER_NAMES[tier], BAR_X + BAR_W + 6, y, high ? kit.GOLD_TEXT : kit.RED_TEXT);
      }
      const list = wants[i]!;
      for (let j = 0; j < list.length; j++) {
        const want = list[j]!;
        const wx = WANT_X + j * WANT_W;
        const wy = y + WANTS_DY;
        if (!want.offered) {
          // Not in the drawer yet: it will come.
          r.rect(wx + 1, wy + 3, 3, 1, kit.INK_FAINT);
          kit.text(r, want.label, wx + 8, wy, kit.INK_FAINT);
        } else if (want.met) {
          r.rect(wx, wy + 3, 1, 1, kit.GREEN_TEXT);
          r.rect(wx + 1, wy + 4, 1, 1, kit.GREEN_TEXT);
          r.rect(wx + 2, wy + 3, 1, 1, kit.GREEN_TEXT);
          r.rect(wx + 3, wy + 2, 1, 1, kit.GREEN_TEXT);
          r.rect(wx + 4, wy + 1, 1, 1, kit.GREEN_TEXT);
          kit.text(r, want.label, wx + 8, wy, kit.GREEN_TEXT);
        } else {
          r.rect(wx + 1, wy + 1, 1, 1, kit.RED_TEXT);
          r.rect(wx + 3, wy + 1, 1, 1, kit.RED_TEXT);
          r.rect(wx + 2, wy + 2, 1, 1, kit.RED_TEXT);
          r.rect(wx + 1, wy + 3, 1, 1, kit.RED_TEXT);
          r.rect(wx + 3, wy + 3, 1, 1, kit.RED_TEXT);
          kit.text(r, want.label, wx + 8, wy, kit.INK_SOFT);
        }
      }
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

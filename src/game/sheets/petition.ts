// The petition sheet: somebody stands up in the moot and wants an answer. It can't be
// dismissed, and the reign waits for it.
import { PETITIONS, type PetitionDef } from '../../content/moot';
import { measure } from '../../gfx/font';
import type { Renderer } from '../../gfx/renderer';
import type { FactionId } from '../../sim/types';
import { issue, type World } from '../../sim/world';
import { kit, type Sheet, type SheetButton } from '../../ui';
import { effectLines } from './effects';

export const PETITION_ID = 'petition';
/** Button ids: option 0 is the yes. */
export const YES_ID = 'yes';
export const NO_ID = 'no';

const X = 12;
const TEXT_Y = 27;
const LINE_H = 10;
const BTN_W = 100;
const BTN_H = 40;
const BTN_X = [14, 126] as const;
/** Each summary has the half of the sheet under its button. */
export const SUMMARY_W = 108;

const FACTION_LABELS: Readonly<Record<FactionId, string>> = {
  ceorls: 'THE CEORLS ASK',
  thegns: 'THE THEGNS ASK',
  monks: 'THE MONKS ASK',
};
const FACTION_ICONS: Readonly<Record<FactionId, string>> = {
  ceorls: 'icon_ceorls',
  thegns: 'icon_thegns',
  monks: 'icon_monks',
};

export function petitionById(id: string): PetitionDef | null {
  for (let i = 0; i < PETITIONS.length; i++) {
    const p = PETITIONS[i] as PetitionDef;
    if (p.id === id) return p;
  }
  return null;
}

export interface PetitionSheet {
  sheet: Sheet;
  /** Lays the sheet out for this petition. */
  show(def: PetitionDef): void;
}

export function createPetitionSheet(w: World, close: () => void): PetitionSheet {
  const yes: SheetButton = {
    id: YES_ID,
    x: BTN_X[0],
    y: 0,
    w: BTN_W,
    h: BTN_H,
    label: '',
    state: 'primary',
  };
  const no: SheetButton = {
    id: NO_ID,
    x: BTN_X[1],
    y: 0,
    w: BTN_W,
    h: BTN_H,
    label: '',
    state: 'normal',
  };
  let def: PetitionDef | null = null;
  let summaries: [string[], string[]] = [[], []];

  function show(p: PetitionDef): void {
    def = p;
    const by = TEXT_Y + p.text.length * LINE_H + 5;
    yes.y = by;
    no.y = by;
    yes.label = p.options[0].label;
    no.label = p.options[1].label;
    summaries = [
      effectLines(p.options[0].effect, !!p.options[0].promise, SUMMARY_W, measure),
      effectLines(p.options[1].effect, !!p.options[1].promise, SUMMARY_W, measure),
    ];
    const lines = Math.max(summaries[0].length, summaries[1].length);
    sheet.height = by + BTN_H + 4 + lines * LINE_H + 7;
  }

  function draw(r: Renderer, top: number): void {
    if (!def) return;
    kit.icon(r, FACTION_ICONS[def.faction], X, top + 7);
    kit.text(r, def.speaker, X + 15, top + 9);
    kit.text(r, FACTION_LABELS[def.faction], 228, top + 9, kit.INK_SOFT, 'right');
    kit.rule(r, X, top + 21, 216);
    for (let i = 0; i < def.text.length; i++) {
      kit.text(r, def.text[i] as string, X, top + TEXT_Y + i * LINE_H);
    }
    for (let o = 0; o < 2; o++) {
      const lines = summaries[o] as string[];
      const cx = (BTN_X[o] as number) + BTN_W / 2;
      for (let i = 0; i < lines.length; i++) {
        const y = top + yes.y + BTN_H + 4 + i * LINE_H;
        kit.text(r, lines[i] as string, cx, y, kit.INK_SOFT, 'center');
      }
    }
  }

  const sheet: Sheet = {
    id: PETITION_ID,
    height: 150,
    modal: true,
    buttons: [yes, no],
    draw,
    onButton(id) {
      issue(w, { type: 'petition', choice: id === YES_ID ? 0 : 1 });
      close();
    },
  };
  return { sheet, show };
}

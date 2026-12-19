// The oath sheet: the spring moot's offers, one card a faction. The petition sheet's
// sibling: it can't be dismissed, and the reign waits for it.
import { OATH_TEXT } from '../../content/oaths';
import type { Renderer } from '../../gfx/renderer';
import type { FactionId, OathOffer } from '../../sim/types';
import { issue, type World } from '../../sim/world';
import { kit, type Sheet, type SheetButton } from '../../ui';
import { deadlineText, needText, priceText } from '../moot';

export const OATH_ID = 'oath';
/** Button ids: `oath0`..`oath2` swear that card, `oathnone` swears nothing. */
export const OATH_BTN = 'oath';
export const OATH_NONE_ID = 'oathnone';
export const OATH_CARDS = 3;

const X = 12;
const W = 216;
const CARDS_Y = 26;
/** As tall as the petition's buttons: about 65 CSS px on a phone. */
export const CARD_H = 40;
const CARD_GAP = 4;
const NONE_H = 30;

const FACTION_LABELS: Readonly<Record<FactionId, string>> = {
  ceorls: 'THE CEORLS',
  thegns: 'THE THEGNS',
  monks: 'THE MONKS',
};
const FACTION_ICONS: Readonly<Record<FactionId, string>> = {
  ceorls: 'icon_ceorls',
  thegns: 'icon_thegns',
  monks: 'icon_monks',
};

/** What one card says. */
export interface OathCard {
  faction: FactionId;
  /** "12 crofts" */
  need: string;
  /** "by spring, year 4" */
  deadline: string;
  /** "+120 RENOWN" */
  price: string;
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The words on an offer's card, with the deadline counted from today. */
export function oathCard(w: World, o: OathOffer): OathCard {
  return {
    faction: o.faction,
    need: capital(needText(o.need)),
    deadline: deadlineText(w, o.seasons),
    price: priceText(o.renown),
  };
}

export interface OathSheet {
  sheet: Sheet;
  /** Lays the sheet out for these offers (one to three). */
  show(offers: readonly OathOffer[]): void;
}

export function createOathSheet(w: World, close: () => void): OathSheet {
  const cardButtons: SheetButton[] = [];
  for (let i = 0; i < OATH_CARDS; i++) {
    cardButtons.push({
      id: OATH_BTN + i,
      x: X,
      y: CARDS_Y + i * (CARD_H + CARD_GAP),
      w: W,
      h: CARD_H,
      label: '',
      state: 'normal',
    });
  }
  const none: SheetButton = {
    id: OATH_NONE_ID,
    x: X,
    y: 0,
    w: W,
    h: NONE_H,
    label: OATH_TEXT.none,
    state: 'normal',
  };
  let cards: OathCard[] = [];

  function show(offers: readonly OathOffer[]): void {
    cards = [];
    sheet.buttons.length = 0;
    for (let i = 0; i < offers.length && i < OATH_CARDS; i++) {
      cards.push(oathCard(w, offers[i] as OathOffer));
      sheet.buttons.push(cardButtons[i] as SheetButton);
    }
    none.y = CARDS_Y + cards.length * (CARD_H + CARD_GAP);
    sheet.buttons.push(none);
    sheet.height = none.y + NONE_H + 8;
  }

  function draw(r: Renderer, top: number): void {
    kit.text(r, OATH_TEXT.title, 120, top + 9, kit.INK_TEXT, 'center');
    kit.rule(r, X, top + 21, W);
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i] as OathCard;
      const y = top + CARDS_Y + i * (CARD_H + CARD_GAP);
      kit.icon(r, FACTION_ICONS[c.faction], X + 6, y + 12);
      kit.text(r, c.need, X + 24, y + 8);
      kit.text(r, c.deadline, X + 24, y + 20, kit.INK_SOFT);
      kit.text(r, c.price, X + W - 6, y + 8, kit.GOLD_TEXT, 'right');
      kit.text(r, FACTION_LABELS[c.faction], X + W - 6, y + 21, kit.INK_SOFT, 'right', 'small');
    }
  }

  const sheet: Sheet = {
    id: OATH_ID,
    height: 196,
    modal: true,
    buttons: [],
    zeroId: OATH_NONE_ID,
    draw,
    onButton(id) {
      const choice = id === OATH_NONE_ID ? -1 : Number(id.slice(OATH_BTN.length));
      issue(w, { type: 'oath', choice });
      close();
    },
  };
  show([]);
  return { sheet, show };
}

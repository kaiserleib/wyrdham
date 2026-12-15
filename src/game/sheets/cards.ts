// The bounty card (a lair or a foe: put silver on it) and the hero card (who that is).
import { FOES, LAIRS } from '../../content/foes';
import { HEROES, HERO_RULES } from '../../content/heroes';
import { COST_LINES } from '../../content/lines';
import { MADDER, MEADOW } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { drainCommands } from '../../sim/commands';
import { heroPrice } from '../../sim/queries';
import type { Bounty, Foe, Hero, Lair } from '../../sim/types';
import { issue, type World } from '../../sim/world';
import { kit, type Sheet, type SheetButton } from '../../ui';
import { bountyOn, heroStatus, shortName } from '../heroes';

export const BOUNTY_ID = 'bounty';
export const POST_ID = 'post';
export const HERO_ID = 'hero';
export const BOUNTY_H = 112;
/** Tall enough to cover the bottom bar's buttons. */
export const CLEARED_H = 66;
export const HERO_H = 66;

const X = 12;
const BAR_W = 90;
const STEP = HERO_RULES.bountyStep;
const POST_LABEL = `POST ${STEP} SILVER`;
export const CLEARED_LINE = 'Cleared.';
export const NO_HERO_LINE = 'No hero in the burh to take it.';
export const FULL_LINE = 'Four bounties is the limit.';

export interface BountyCard {
  sheet: Sheet;
  showLair(lair: Lair): void;
  showFoe(foe: Foe): void;
}

/** The hero who would go for the least: idle ones first, then the lowest level. */
function cheapestHero(w: World): Hero | null {
  let best: Hero | null = null;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (!h.active || h.kind === 'fyrd') continue;
    if (!best) best = h;
    else if ((h.state === 'idle') !== (best.state === 'idle')) {
      if (h.state === 'idle') best = h;
    } else if (h.level < best.level) best = h;
  }
  return best;
}

export function createBountyCard(w: World): BountyCard {
  const post: SheetButton = {
    id: POST_ID,
    x: X,
    y: 70,
    w: 216,
    h: 34,
    label: POST_LABEL,
    icon: 'icon_silver',
    state: 'primary',
  };
  const withPost = [post];
  const none: SheetButton[] = [];

  let target: 'lair' | 'foe' = 'lair';
  let lair: Lair | null = null;
  let foe: Foe | null = null;
  let name = '';
  let hp = '';
  let frac = 0;
  let silver = '';
  let rate = '';
  let why = '';
  let cleared = false;

  function targetId(): number {
    return target === 'lair' ? (lair?.id ?? 0) : (foe?.id ?? 0);
  }

  function has(id: number): boolean {
    for (let i = 0; i < w.bounties.length; i++) {
      const b = w.bounties[i] as Bounty;
      if (b.target === target && b.targetId === id) return true;
    }
    return false;
  }

  function refresh(): void {
    const id = targetId();
    const cur = target === 'lair' ? (lair as Lair) : (foe as Foe);
    cleared = target === 'lair' && (lair as Lair).cleared;
    hp = `${Math.max(0, Math.ceil(cur.hp))}/${cur.maxHp}`;
    frac = cur.hp / cur.maxHp;
    const on = bountyOn(w, target, id);
    silver = `SILVER ON IT: ${on}`;
    const h = cheapestHero(w);
    if (!h) rate = NO_HERO_LINE;
    else {
      const price = heroPrice(w, h.level);
      rate = on >= price ? `${shortName(h)} will go for that.` : `${shortName(h)} wants ${price}.`;
    }
    const full = !has(id) && w.bounties.length >= HERO_RULES.maxBounties;
    why = w.town.silver < STEP ? `${COST_LINES.silver}.` : full ? FULL_LINE : '';
    post.state = why ? 'disabled' : 'primary';
    sheet.buttons = cleared ? none : withPost;
    sheet.height = cleared ? CLEARED_H : BOUNTY_H;
  }

  function draw(r: Renderer, top: number): void {
    kit.text(r, name, X, top + 8);
    if (cleared) {
      kit.text(r, CLEARED_LINE, X, top + 22, kit.GREEN_TEXT);
      return;
    }
    kit.bar(r, X, top + 21, BAR_W, 7, frac, MADDER.base);
    kit.text(r, hp, X + BAR_W + 5, top + 21, kit.INK_SOFT);
    kit.iconText(r, 'icon_silver', silver, X, top + 33);
    kit.text(r, rate, X, top + 46, kit.INK_SOFT);
    if (why) kit.text(r, why, X, top + 57, kit.RED_TEXT);
  }

  const sheet: Sheet = {
    id: BOUNTY_ID,
    height: BOUNTY_H,
    buttons: withPost,
    draw,
    onButton(id) {
      if (id !== POST_ID) return;
      issue(w, { type: 'bounty', target, targetId: targetId() });
      // The reign is stopped while a card is up, so the order would sit in the queue
      // until it closed. Run it now: the card and the hoard show the silver move, and
      // the button can be tapped again. (Nothing else can be queued or change meanwhile.)
      drainCommands(w);
      refresh();
    },
  };

  return {
    sheet,
    showLair(l) {
      target = 'lair';
      lair = l;
      foe = null;
      name = LAIRS[l.kind].name;
      refresh();
    },
    showFoe(f) {
      target = 'foe';
      foe = f;
      lair = null;
      name = FOES[f.kind].name;
      refresh();
    },
  };
}

export interface HeroCard {
  sheet: Sheet;
  show(h: Hero): void;
}

export function createHeroCard(): HeroCard {
  let hero: Hero | null = null;
  let line = '';
  let hp = '';
  let status = '';

  function draw(r: Renderer, top: number): void {
    const h = hero;
    if (!h) return;
    kit.text(r, h.name, X, top + 8);
    kit.text(r, line, X, top + 20, kit.INK_SOFT);
    kit.bar(r, X, top + 33, BAR_W, 7, h.hp / h.maxHp, MEADOW.base);
    kit.text(r, hp, X + BAR_W + 5, top + 33, kit.INK_SOFT);
    kit.text(r, status, X, top + 46);
  }

  const sheet: Sheet = {
    id: HERO_ID,
    height: HERO_H,
    buttons: [],
    draw,
    onButton() {},
  };
  return {
    sheet,
    show(h) {
      hero = h;
      const kind = HEROES[h.kind].name.toUpperCase();
      const kills = `KILLS ${h.kills}`;
      // The fyrd have no levels.
      line = h.kind === 'fyrd' ? `${kind}  ${kills}` : `${kind}  LEVEL ${h.level}  ${kills}`;
      hp = `${Math.max(0, Math.ceil(h.hp))}/${Math.ceil(h.maxHp)}`;
      status = heroStatus(h);
    },
  };
}

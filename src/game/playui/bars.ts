// The top bar (stores, calendar, mood, pause) and the bottom bar (DOOMS, SPEED, CHARTER).
// Everything here draws in buffer coordinates: the caller has zeroed `offsetY` and the shake.
import { SEASON_SECONDS } from '../../content/economy';
import { GOLDLEAF, INK, MADDER, MEADOW, VELLUM } from '../../gfx/palette';
import type { Renderer, SpriteOpts } from '../../gfx/renderer';
import { WORLD_W } from '../../sim/types';
import type { World } from '../../sim/world';
import { kit } from '../../ui';
import type { HudLayout } from './layout';
import {
  BAR_BTN_H,
  BAR_BTN_W,
  BAR_BTN_X,
  BAR_BTN_Y,
  BAR_IDS,
  BAR_Y,
  PAUSE_PLATE,
  STRIP_Y,
  TOP_H,
  type PlayState,
} from './state';

const SEASON_ICONS = [
  'icon_season_spring',
  'icon_season_summer',
  'icon_season_autumn',
  'icon_season_winter',
] as const;
const BAR_LABELS = ['DOOMS', 'SPEED 1X', 'CHARTER'] as const;
const FAST_LABEL = 'SPEED 2X';
const pauseRect = { x: 0, y: 0, w: PAUSE_PLATE.w, h: PAUSE_PLATE.h };
const pauseOpts = { icon: 'icon_pause', pressed: false };
const shieldOpts: SpriteOpts = { frame: 0 };

function store(r: Renderer, icon: string, str: string, x: number, y: number, flash: number): void {
  kit.iconText(r, icon, str, x, y, flash > 0 ? kit.RED_TEXT : kit.INK_TEXT);
}

export function drawTopBar(w: World, r: Renderer, st: PlayState, l: HudLayout): void {
  const y0 = l.pfTop;
  // A tall phone's upper band is plain vellum, one piece with the bar.
  r.rect(0, 0, WORLD_W, y0 + TOP_H, VELLUM.base);
  r.rect(0, y0 + TOP_H - 2, WORLD_W, 1, VELLUM.edge);
  r.rect(0, y0 + TOP_H - 1, WORLD_W, 1, INK);

  const t = w.town;
  const f = st.flash;
  store(r, 'icon_food', st.food.of(Math.floor(t.food)), 5, y0 + 3, f.food);
  store(r, 'icon_wood', st.wood.of(Math.floor(t.wood)), 54, y0 + 3, f.wood);
  store(r, 'icon_silver', st.silver.of(Math.floor(t.silver)), 103, y0 + 3, f.silver);
  // Heads over beds: the number that says when to raise another cot.
  store(r, 'icon_folk', st.folk.of(Math.floor(t.folk), Math.floor(t.beds)), 152, y0 + 3, 0);

  if (st.year !== w.cal.year) {
    st.year = w.cal.year;
    st.yearText = `YEAR ${w.cal.year}`;
  }
  kit.text(r, st.yearText, 5, y0 + 17);
  kit.icon(r, SEASON_ICONS[w.cal.season] as string, 44, y0 + 16);
  const into = (w.run.time % SEASON_SECONDS) / SEASON_SECONDS;
  kit.bar(r, 56, y0 + 17, 60, 7, into, GOLDLEAF.base);

  const mood = t.mood;
  const face = mood >= 60 ? 'icon_mood_good' : mood >= 30 ? 'icon_mood_ok' : 'icon_mood_bad';
  const tint = mood >= 60 ? MEADOW.base : mood >= 30 ? GOLDLEAF.base : MADDER.base;
  kit.icon(r, face, 152, y0 + 16);
  kit.bar(r, 164, y0 + 17, 40, 7, mood / 100, tint);

  pauseRect.x = PAUSE_PLATE.x;
  pauseRect.y = y0 + PAUSE_PLATE.y;
  kit.button(r, pauseRect, '', 'normal', pauseOpts);
}

export function drawBottomBar(r: Renderer, st: PlayState, l: HudLayout): void {
  const y0 = l.pfTop;
  // The chronicle strip, the bar, and a tall phone's lower band: one sheet of vellum.
  r.rect(0, y0 + STRIP_Y, WORLD_W, l.height - (y0 + STRIP_Y), VELLUM.base);
  r.rect(0, y0 + STRIP_Y, WORLD_W, 1, INK);
  r.rect(0, y0 + BAR_Y, WORLD_W, 1, VELLUM.edge);

  for (let i = 0; i < BAR_IDS.length; i++) {
    const id = BAR_IDS[i] as string;
    const down = st.barDown === id && st.barOver ? 1 : 0;
    const x = BAR_BTN_X[i] as number;
    const y = y0 + BAR_BTN_Y + down;
    shieldOpts.frame = i;
    r.sprite('ui_shield', x + BAR_BTN_W / 2, y + BAR_BTN_H / 2, shieldOpts);
    if (i === 1) {
      // The boss shows the pace: one chevron or two, gilded at 2x.
      const cx = x + BAR_BTN_W / 2;
      const cy = y + BAR_BTN_H / 2 - 5;
      r.rect(cx - 8, cy - 7, 16, 14, INK);
      r.rect(cx - 7, cy - 6, 14, 12, st.speed === 2 ? GOLDLEAF.base : VELLUM.light);
      kit.icon(r, st.speed === 2 ? 'icon_speed_2' : 'icon_speed_1', cx - 4, cy - 4);
    }
    // The name on a vellum ribbon across the lower rim.
    const rw = BAR_BTN_W - 8;
    const ry = y + BAR_BTN_H - 16;
    r.rect(x + 4, ry, rw, 13, INK);
    r.rect(x + 5, ry + 1, rw - 2, 11, down ? VELLUM.shade : VELLUM.light);
    r.rect(x + 5, ry + 10, rw - 2, 2, down ? VELLUM.shade : VELLUM.edge);
    const label = i === 1 && st.speed === 2 ? FAST_LABEL : (BAR_LABELS[i] as string);
    kit.text(r, label, x + BAR_BTN_W / 2, ry + 2, kit.INK_TEXT, 'center');
  }
}

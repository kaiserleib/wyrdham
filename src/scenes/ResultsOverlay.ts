import { playSong } from '../audio';
import type { Renderer } from '../gfx/renderer';
import {
  BANDS_CYAN,
  BANDS_PINK,
  bigTextWidth,
  countUp,
  dim,
  drawBigText,
  drawPanel,
  drawSpriteScaled,
  formatScore,
  judgement,
  kit,
  MenuScene,
  sfx,
  type Judgement,
  type MenuItem,
} from '../ui';
import { BTN_H, MARGIN, plainButton } from './common';
import { flow, type ResultsData } from './flow';

const LABELS: Readonly<Record<string, string>> = { retry: 'RULE AGAIN', menu: 'SHIRES' };
const COUNT_TIME = 0.8;
const GOAL_H = 13;
const UNLOCK_H = 18;
const TORC_H = 40;
const PAD = MARGIN + 12;
/** Renown's terms: two columns of rows this tall. */
const PART_H = 10;
const SEED_H = 12;

/** The king's judgement: how the reign ended, what it earned, then rule again or pick a shire. */
export class ResultsOverlay extends MenuScene {
  private data: ResultsData | null = null;
  private j: Judgement | null = null;
  private boxY = 0;
  private boxH = 0;
  // Where each block starts, from the panel's top.
  private goalsY = 0;
  private partsY = 0;
  private renownY = 0;
  private lineY = 0;
  private unlocksY = 0;
  private closing = false;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    this.data = (data as ResultsData | undefined) ?? null;
    const d = this.data;
    this.j = d
      ? judgement(
          { ...d.summary, seed: d.launch.wyrdSeed, depth: d.launch.depth },
          d.result,
          d.summary.renown,
        )
      : null;
    // The reign's songs end with it; the king is heard over the theme.
    playSong('theme');
  }

  protected layout(w: number, h: number): void {
    const j = this.j;
    if (!j) return;
    const seedH = j.seedLine ? SEED_H : 0;
    this.goalsY = 50 + seedH;
    this.partsY = this.goalsY + j.goals.length * GOAL_H + 6;
    const partRows = Math.ceil(j.parts.length / 2);
    this.renownY = this.partsY + partRows * PART_H + (partRows ? 6 : 2);
    this.lineY = this.renownY + 16 + TORC_H + 4;
    this.unlocksY = this.lineY + j.line.length * 10 + 8;
    const buttonsY = this.unlocksY + j.unlocks.length * UNLOCK_H + (j.unlocks.length ? 4 : 0);
    this.boxH = buttonsY + BTN_H + 10;
    this.boxY = Math.max(2, Math.floor((h - this.boxH) / 2));
    // Side by side: the renown's terms took the room the second row had.
    const bx = PAD;
    const bw = Math.floor((w - PAD * 2 - 4) / 2);
    this.menu.setItems(
      Object.keys(LABELS).map((id, i) =>
        this.button(id, bx + i * (bw + 4), this.boxY + buttonsY, bw, BTN_H),
      ),
    );
  }

  protected activate(it: MenuItem): void {
    const d = this.data;
    if (!d || this.closing) return;
    this.closing = true;
    sfx('ui_confirm');
    if (it.id === 'retry') this.later(() => flow.launch(d.launch));
    else this.later(() => flow.shires());
  }

  protected override back(): void {
    const it = this.menu.items.find((i) => i.id === 'menu');
    if (it) this.activate(it);
  }

  protected draw(r: Renderer): void {
    const j = this.j;
    if (!j) return;
    // Fades in, so the last moment of the reign isn't cut off.
    dim(r, Math.min(0.65, this.t * 2));
    const w = r.width;
    const y = this.boxY;
    const left = PAD;
    const right = w - PAD;
    drawPanel(r, MARGIN, y, w - MARGIN * 2, this.boxH);

    kit.text(r, j.shire.toUpperCase(), w / 2, y + 12, kit.INK_SOFT, 'center');
    const scale = bigTextWidth(j.headline, 2) <= right - left + 12 ? 2 : 1;
    drawBigText(r, j.headline, w / 2, y + 24, scale, j.won ? BANDS_CYAN : BANDS_PINK);
    if (j.seedLine) kit.text(r, j.seedLine, w / 2, y + 43, kit.GOLD_TEXT, 'center');
    kit.rule(r, left, y + this.goalsY - 6, right - left);

    for (let i = 0; i < j.goals.length; i++) {
      const g = j.goals[i]!;
      const gy = y + this.goalsY + i * GOAL_H;
      kit.icon(r, g.met ? 'icon_tick' : 'icon_cross', left, gy);
      kit.text(r, g.text, left + 14, gy + 1, g.met ? kit.INK_TEXT : kit.INK_SOFT);
    }

    // Where the renown came from, down the left column and then the right.
    const rows = Math.ceil(j.parts.length / 2);
    const colW = Math.floor((right - left - 8) / 2);
    for (let i = 0; i < j.parts.length; i++) {
      const p = j.parts[i]!;
      const px = left + (i < rows ? 0 : colW + 8);
      const py = y + this.partsY + (i < rows ? i : i - rows) * PART_H;
      kit.text(r, p.label, px, py, kit.INK_SOFT);
      kit.text(r, p.amount, px + colW, py, p.bad ? kit.RED_TEXT : kit.INK_TEXT, 'right');
    }

    const ry = y + this.renownY;
    if (rows) kit.rule(r, left, ry - 4, right - left);
    kit.text(r, 'RENOWN', left, ry, kit.INK_SOFT);
    kit.text(
      r,
      formatScore(countUp(j.renown, this.t, COUNT_TIME)),
      right,
      ry,
      kit.INK_TEXT,
      'right',
    );

    // The torc is handed over once the count is done.
    const counted = this.t >= COUNT_TIME;
    const ty = ry + 16;
    drawSpriteScaled(r, `icon_torc_${counted ? j.torc : 0}`, left + 23, ty + 17, 3);
    if (counted) {
      kit.text(r, j.torcName, left + 56, ty + 6, j.torc > 0 ? kit.INK_TEXT : kit.INK_SOFT);
      if (j.newBest && Math.floor(this.t * 3) % 2 === 0) {
        kit.text(r, 'NEW BEST', left + 56, ty + 19, kit.RED_TEXT);
      } else if (!j.newBest) {
        kit.text(r, `BEST ${formatScore(j.bestRenown)}`, left + 56, ty + 19, kit.INK_SOFT);
      }
    }

    for (let i = 0; i < j.line.length; i++) {
      kit.text(r, j.line[i] as string, w / 2, y + this.lineY + i * 10, kit.BLUE_TEXT, 'center');
    }

    for (let i = 0; i < j.unlocks.length; i++) {
      const u = j.unlocks[i]!;
      const uy = y + this.unlocksY + i * UNLOCK_H;
      // Heirloom icons are 15 px, the tick 9: centre both in the same 15 px column.
      const inset = u.icon === 'icon_tick' ? 3 : 0;
      kit.icon(r, u.icon, left + inset, uy + inset);
      kit.text(r, u.label, left + 21, uy + 4, kit.GOLD_TEXT);
      kit.text(r, u.name, right, uy + 4, kit.INK_TEXT, 'right');
    }

    for (const it of this.menu.items) {
      plainButton(r, it, LABELS[it.id] ?? it.id, this.focused(it.id), this.pressed(it.id));
    }
  }
}

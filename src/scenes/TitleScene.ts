import { playSong } from '../audio';
import { VELLUM } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { platform } from '../platform';
import { bestRenown, getSave, reeveTitle, torcPoints, type SaveData } from '../meta';
import { drawLogo, formatScore, GAME_VERSION, kit, MenuScene, sfx, type MenuItem } from '../ui';
import { BTN_H, MARGIN, pageTop, plainButton } from './common';
import { flow } from './flow';

const LABELS: Readonly<Record<string, string>> = {
  play: 'PLAY',
  heirlooms: 'HEIRLOOMS',
  records: 'RECORDS',
  settings: 'SETTINGS',
};
const STEP = BTN_H + 6;
/** The reeve's title sits between the logo and the buttons. */
const TITLE_Y = 142;

export class TitleScene extends MenuScene {
  private top = 0;
  private leaving = false;

  /** `save` pins the screen to a crafted save (the gallery); the game reads the live one. */
  constructor(private readonly save?: Readonly<SaveData>) {
    super();
  }

  override enter(): void {
    // Before the first gesture this is remembered and starts on unlock.
    playSong('theme');
  }

  protected layout(w: number, h: number): void {
    this.top = pageTop(h);
    const y0 = this.top + 156;
    this.menu.setItems(
      Object.keys(LABELS).map((id, i) =>
        this.button(id, MARGIN * 2, y0 + i * STEP, w - MARGIN * 4, BTN_H),
      ),
    );
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    sfx('ui_confirm');
    if (it.id === 'settings') {
      this.later(() => flow.settings());
      return;
    }
    this.leaving = true;
    if (it.id === 'heirlooms') this.later(() => flow.heirlooms());
    else if (it.id === 'records') this.later(() => flow.records());
    else this.later(() => flow.shires());
  }

  /** Android's Back button on the first screen leaves the app; Esc elsewhere does nothing. */
  protected override back(): void {
    if (!this.leaving) platform.leaveApp?.();
  }

  protected draw(r: Renderer): void {
    // The logo drops in over the first half second.
    const drop = Math.max(0, 1 - this.t / 0.5);
    drawLogo(r, r.width / 2, this.top + 22 - Math.round(drop * drop * 70));
    for (const it of this.menu.items) {
      plainButton(r, it, LABELS[it.id] ?? it.id, this.focused(it.id), this.pressed(it.id));
    }
    const save = this.save ?? getSave();
    // Who the player is by now, once the logo has landed.
    if (drop === 0) {
      kit.text(
        r,
        reeveTitle(save).toUpperCase(),
        r.width / 2,
        this.top + TITLE_Y,
        kit.GOLD_TEXT,
        'center',
      );
    }
    const best = bestRenown(save);
    const last = this.menu.items[this.menu.items.length - 1];
    if (best > 0 && last) {
      const y = last.y + last.h + 14;
      const cx = r.width / 2;
      kit.iconText(r, 'icon_torc_3', `${torcPoints(save)}`, cx - 76, y - 1, kit.GOLD_TEXT);
      kit.text(r, 'BEST RENOWN', cx + 30, y, kit.INK_SOFT, 'right');
      kit.text(r, formatScore(best), cx + 36, y, kit.GOLD_TEXT);
    }
    // On the ink strip under the page, so a light colour and no shadow.
    kit.text(r, `v${GAME_VERSION}`, 4, r.height - 9, VELLUM.edge, 'left', 'small');
  }
}

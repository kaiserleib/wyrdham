// HUD and menu icons.
import { CHROME, WHITE } from '../gfx/palette';
import { defineSprite } from '../gfx/sprite';
import { rampPal } from './grid';

defineSprite('icon_pause', {
  palette: rampPal(CHROME, WHITE),
  frames: [
    `
    ooo.ooo
    ohl.ohl
    olb.olb
    olb.olb
    olb.olb
    obd.obd
    ooo.ooo`,
  ],
});

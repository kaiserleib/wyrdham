import '../../src/art';
import type { ScenePointer } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { GOLDLEAF, INK, MADDER, MEADOW, VELLUM, WOAD } from '../../src/gfx/palette';
import { spriteIds } from '../../src/gfx/sprite';
import { getCompiled } from '../../src/gfx/spriteCache';
import * as kit from '../../src/ui/kit';
import { logoCanvas } from '../../src/ui/logo';
import { SheetHost, type Sheet, type SheetButton } from '../../src/ui/sheet';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const KINDS = [
  ['cot', 'COT', '5 WOOD'],
  ['farm', 'FARM', '8 WOOD'],
  ['fisher', 'FISHER', '8 WOOD'],
  ['woodcutter', 'WOODCUTTER', '6 WOOD'],
  ['well', 'WELL', '10 WOOD'],
  ['alehouse', 'ALEHOUSE', '15 WOOD'],
  ['market', 'MARKET', '20 WOOD'],
  ['minster', 'MINSTER', '30 WOOD'],
  ['smithy', 'SMITHY', '25 WOOD'],
  ['tower', 'TOWER', '20 WOOD'],
  ['lodge', 'LODGE', '25 WOOD'],
  ['hide', 'HIDE', '20 WOOD'],
  ['runestone', 'RUNE STONE', '40 SILVER'],
] as const;

/** A stand-in build drawer: three columns of 76×30, as design.md lays it out. */
function drawer(log: (s: string) => void): Sheet {
  const buttons: SheetButton[] = KINDS.map(([id, label, sub], i) => ({
    id,
    x: 4 + (i % 3) * 78,
    y: 34 + Math.floor(i / 3) * 32,
    w: 76,
    h: 30,
    label,
    sub,
    icon: `icon_bld_${id}`,
    state: id === 'minster' ? 'disabled' : 'normal',
    dim: id === 'smithy',
  }));
  buttons.push({ id: 'raise', x: 160, y: 162, w: 72, h: 34, label: 'RAISE', state: 'primary' });
  return {
    id: 'drawer',
    height: 204,
    buttons,
    draw(r, top) {
      kit.text(r, 'RAISE WHAT?', 12, top + 13);
      kit.rule(r, 12, top + 27, 196);
      kit.text(r, 'MINSTER: DISABLED', 86, top + 170, kit.INK_SOFT, 'left', 'small');
      kit.text(r, 'SMITHY: DIM, PRESSES', 86, top + 180, kit.INK_SOFT, 'left', 'small');
    },
    onButton: (id) => log(`onButton('${id}')`),
    onClose: () => log('onClose()'),
  };
}

/** A stand-in petition: modal, two 100×40 answers. */
function petition(log: (s: string) => void, host: SheetHost): Sheet {
  const lines = kit.wrapText(
    'The ceorls ask for a feast before the harvest. They have brought their own horns.',
    34,
  );
  return {
    id: 'petition',
    height: 150,
    modal: true,
    buttons: [
      {
        id: 'yes',
        x: 14,
        y: 100,
        w: 100,
        h: 40,
        label: 'A FEAST',
        sub: '-20 FOOD',
        state: 'primary',
      },
      {
        id: 'no',
        x: 126,
        y: 100,
        w: 100,
        h: 40,
        label: 'RAZE IT',
        sub: 'THEY SULK',
        state: 'danger',
      },
    ],
    draw(r, top) {
      kit.iconText(r, 'icon_ceorls', 'OSRIC THE CEORL', 14, top + 14);
      kit.rule(r, 14, top + 32, 212);
      lines.forEach((l, i) => kit.text(r, l, 14, top + 42 + i * 10));
    },
    onButton(id) {
      log(`onButton('${id}')`);
      host.close();
    },
    onClose: () => log('onClose()'),
  };
}

function iconSection(root: HTMLElement): void {
  const groups: [string, (id: string) => boolean][] = [
    ['Resources, moods, seasons', (id) => /^icon_(food|wood|silver|folk|mood|season)/.test(id)],
    ['Factions, torcs', (id) => /^icon_(ceorls|thegns|monks|torc)/.test(id)],
    ['Dooms, heirlooms', (id) => /^icon_(doom|heirloom)/.test(id)],
    ['Buildings', (id) => id.startsWith('icon_bld_')],
    ['Controls', (id) => /^icon_(pause|speed|close|lock|tick|cross)/.test(id)],
    ['Furniture', (id) => id.startsWith('ui_')],
  ];
  const ids = spriteIds();
  for (const [name, test] of groups) {
    const row = el('div', { class: 'grid' });
    for (const id of ids.filter(test)) {
      const c = getCompiled(id);
      if (!c) continue;
      const cell = el('div', { class: 'card' });
      const line = el('div', { class: 'row' });
      for (const z of [1, 3]) {
        const { canvas, ctx } = pixelCanvas(c.w * c.frames + 4, c.h + 4, z, VELLUM.base);
        for (let f = 0; f < c.frames; f++) {
          ctx.drawImage(c.sheet, f * c.w, 0, c.w, c.h, 2 + f * c.w, 2, c.w, c.h);
        }
        line.append(canvas);
      }
      cell.append(line, el('span', { class: 'label', text: `${id} ${c.w}×${c.h}` }));
      row.append(cell);
    }
    root.append(el('h3', { text: name }), row);
  }
}

function widgetSection(root: HTMLElement, zoom: number): void {
  const W = 240;
  const H = 236;
  const { canvas, ctx } = pixelCanvas(W, H, zoom, INK);
  const r = new CanvasRenderer(ctx);
  kit.panel(r, 4, 4, W - 8, H - 8);
  kit.text(r, 'THE KIT', W / 2, 14, kit.INK_TEXT, 'center');
  kit.rule(r, 20, 27, W - 40);

  const states: kit.ButtonState[] = ['normal', 'pressed', 'disabled', 'primary', 'danger', 'focus'];
  states.forEach((s, i) => {
    const rect = { x: 14 + (i % 3) * 72, y: 36 + Math.floor(i / 3) * 36, w: 68, h: 30 };
    kit.button(r, rect, s.toUpperCase(), s);
  });
  kit.button(r, { x: 14, y: 110, w: 68, h: 30 }, 'RAISE', 'primary', { pressed: true });
  kit.button(r, { x: 86, y: 110, w: 68, h: 30 }, 'RAZE?', 'danger', { focus: true });
  kit.button(r, { x: 158, y: 110, w: 68, h: 30 }, 'WOODCUTTER', 'normal', {
    icon: 'icon_bld_woodcutter',
    sub: '6 WOOD',
  });

  let x = 14;
  for (const [id, n] of [
    ['icon_food', '42'],
    ['icon_wood', '17'],
    ['icon_silver', '120'],
    ['icon_folk', '9'],
  ] as const) {
    x = kit.iconText(r, id, n, x, 150) + 8;
  }
  kit.icon(r, 'icon_mood_good', 150, 150);
  kit.bar(r, 162, 151, 40, 7, 0.7, MEADOW.base);
  kit.icon(r, 'icon_pause', 214, 150);

  kit.text(r, 'bar()', 14, 168, kit.INK_SOFT, 'left', 'small');
  kit.bar(r, 40, 167, 60, 7, 1, GOLDLEAF.base);
  kit.bar(r, 104, 167, 60, 7, 0.4, MADDER.base);
  kit.bar(r, 168, 167, 58, 7, 0.02, WOAD.base);

  const lines = kit.wrapText(
    'Text on vellum is ink with no shadow. wrapText() breaks it at spaces to a width in characters.',
    42,
  );
  lines.forEach((l, i) => kit.text(r, l, 14, 182 + i * 10, i === 0 ? kit.INK_TEXT : kit.INK_SOFT));
  kit.text(r, 'GOLD', 14, 214, kit.GOLD_TEXT);
  kit.text(r, 'RED', 46, 214, kit.RED_TEXT);
  kit.text(r, 'GREEN', 72, 214, kit.GREEN_TEXT);
  kit.text(r, 'BLUE', 108, 214, kit.BLUE_TEXT);
  kit.text(r, 'FAINT', 140, 214, kit.INK_FAINT);
  root.append(el('h3', { text: 'panel, button states, iconText, bar, rule, text' }), canvas);
}

function sheetSection(
  root: HTMLElement,
  zoom: number,
  animate: (fn: (dt: number) => void) => void,
) {
  const W = 240;
  const H = 400;
  const { canvas, ctx } = pixelCanvas(W, H, zoom);
  const r = new CanvasRenderer(ctx);
  const out = el('span', { class: 'label', text: 'Tap the map or a button below.' });
  const log = (s: string): void => {
    out.textContent = s;
  };
  const host = new SheetHost({ bottom: H, bufferH: H });

  const bar = el('div', { class: 'grid' });
  const add = (name: string, fn: () => void): void => {
    const b = el('button', { text: name });
    b.addEventListener('click', fn);
    bar.append(b);
  };
  add('open drawer', () => host.open(drawer(log)));
  add('open petition (modal)', () => host.open(petition(log, host)));
  add('close()', () => host.close());

  const send = (type: ScenePointer['type'], e: PointerEvent): boolean => {
    const b = canvas.getBoundingClientRect();
    return host.pointer({
      type,
      id: e.pointerId,
      pointerType: e.pointerType,
      x: ((e.clientX - b.left) / b.width) * W,
      y: ((e.clientY - b.top) / b.height) * H,
    });
  };
  canvas.style.touchAction = 'none';
  canvas.tabIndex = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus();
    const had = host.current !== null;
    if (!send('down', e) && !had) host.open(drawer(log));
  });
  canvas.addEventListener('pointermove', (e) => send('move', e));
  canvas.addEventListener('pointerup', (e) => send('up', e));
  canvas.addEventListener('pointercancel', (e) => send('cancel', e));
  canvas.addEventListener('keydown', (e) => {
    const nav: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const d = nav[e.key];
    if (d) host.nav(d[0], d[1]);
    else if (e.key === 'Enter' || e.key === ' ') host.confirm();
    else if (e.key === 'Escape') host.close();
    else if (/^[0-9]$/.test(e.key)) host.pick(e.key === '0' ? 10 : Number(e.key));
    else return;
    e.preventDefault();
  });

  animate((dt) => {
    host.update(dt);
    // A stand-in map: meadow plots, so the slide has something to cover.
    for (let ty = 0; ty < 17; ty++) {
      for (let tx = 0; tx < 10; tx++) {
        r.rect(tx * 24, ty * 24, 24, 24, (tx + ty) % 2 ? MEADOW.base : MEADOW.light);
      }
    }
    kit.text(r, `top ${host.top}`, 4, 4, INK, 'left', 'small');
    host.draw(r);
  });
  root.append(
    el('h3', {
      text: 'SheetHost: tap the map to open, tap outside or the cross to close; arrows, Enter, 1-9 and Esc work once the canvas has focus',
    }),
    bar,
    canvas,
    out,
  );
}

function logoSection(root: HTMLElement, zoom: number): void {
  const logo = logoCanvas();
  const row = el('div', { class: 'grid' });
  for (const bg of [VELLUM.base, INK, MEADOW.base]) {
    const { canvas, ctx } = pixelCanvas(logo.width + 16, logo.height + 16, zoom, bg);
    ctx.drawImage(logo, 8, 8);
    row.append(canvas);
  }
  root.append(el('h3', { text: 'logoCanvas(): on vellum, ink and meadow' }), row);
}

registerGallerySection(
  'Kit',
  (root, g) => {
    widgetSection(root, g.zoom);
    sheetSection(root, g.zoom, (fn) => g.animate((dt) => fn(dt)));
    logoSection(root, g.zoom);
    iconSection(root);
  },
  5,
);

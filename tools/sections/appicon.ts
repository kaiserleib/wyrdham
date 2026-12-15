// The app icon as the stores and launchers show it: full square, the maskable variant
// cut to a circle, and the small sizes where it has to read as "a mead hall".
import type { PixelBuffer } from '../../src/gfx/sprite';
import { BUILDABLE } from '../../src/content/buildings';
import { MEADOW, VELLUM } from '../../src/gfx/palette';
import { getCompiled } from '../../src/gfx/spriteCache';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';
import { renderIcon, renderNativeAsset } from '../pwa/icons';

function show(img: PixelBuffer, round = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.w;
  c.height = img.h;
  c.style.width = `${img.w}px`;
  c.style.height = `${img.h}px`;
  if (round) c.style.borderRadius = '50%';
  c.getContext('2d')?.putImageData(
    new ImageData(new Uint8ClampedArray(img.data), img.w, img.h),
    0,
    0,
  );
  return c;
}

/** Each drawer icon beside the building it stands for. */
function drawerIcons(root: HTMLElement, zoom: number): void {
  const row = el('div', { class: 'grid' });
  for (const kind of BUILDABLE) {
    const icon = getCompiled(`icon_bld_${kind}`);
    const bld = getCompiled(`bld_${kind}`);
    if (!icon || !bld) continue;
    const a = pixelCanvas(icon.w + 4, bld.h + 4, zoom, VELLUM.base);
    a.ctx.drawImage(icon.sheet, 0, 0, icon.w, icon.h, 2, bld.h + 2 - icon.h, icon.w, icon.h);
    const b = pixelCanvas(bld.w + 4, bld.h + 4, zoom, MEADOW.base);
    b.ctx.drawImage(bld.sheet, 0, 0, bld.w, bld.h, 2, 2, bld.w, bld.h);
    row.append(el('div', { title: kind }, a.canvas, b.canvas));
  }
  root.append(el('h3', { text: 'icon_bld_* beside bld_*' }), row);
}

registerGallerySection(
  'App icon',
  (root, g) => {
    const row = el('div', { class: 'grid' });
    row.append(
      show(renderIcon(192, 'square')),
      show(renderIcon(192, 'maskable'), true),
      show(renderNativeAsset(108, 108, 'foreground')),
      show(renderNativeAsset(108, 192, 'splash')),
      show(renderIcon(64, 'square')),
      show(renderIcon(48, 'square')),
      show(renderIcon(48, 'maskable'), true),
      show(renderIcon(32, 'square')),
    );
    root.append(
      el('h3', {
        text: 'renderIcon(): 192 square, maskable in a circle, adaptive foreground, splash, 64, 48, 32',
      }),
      row,
    );
    drawerIcons(root, g.zoom);
  },
  95,
);

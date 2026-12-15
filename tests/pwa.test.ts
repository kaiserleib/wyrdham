import { existsSync, readdirSync, readFileSync } from 'node:fs';
import game from '../game.config.json';
import { inflateSync } from 'node:zlib';
import type { Rollup } from 'vite';
import { describe, expect, it } from 'vitest';
import { MADDER, MEADOW, THATCH } from '../src/gfx/palette';
import { ICON_BG, renderIcon, renderNativeAsset, renderScene, SPLASH_BG } from '../tools/pwa/icons';
import { entryFiles, STATIC_PRECACHE, WEB_ICONS } from '../tools/pwa/plugin';
import { encodePng, pngSize } from '../tools/pwa/png';

type Img = { w: number; data: Uint8ClampedArray };
const hexAt = (img: Img, x: number, y: number): string => {
  const i = (y * img.w + x) * 4;
  return `#${[0, 1, 2].map((c) => (img.data[i + c] ?? 0).toString(16).padStart(2, '0')).join('')}`;
};

describe('PWA icons', () => {
  it('icons have the requested size and are fully opaque (iOS shows alpha as black)', () => {
    for (const style of ['square', 'maskable'] as const) {
      for (const size of [32, 180, 192]) {
        const img = renderIcon(size, style);
        expect([img.w, img.h]).toEqual([size, size]);
        for (let i = 3; i < img.data.length; i += 4) expect(img.data[i]).toBe(255);
      }
    }
  });

  it('sits on meadow green; the splash sits on the theme colour', () => {
    expect(ICON_BG).toBe(MEADOW.base);
    expect(hexAt(renderIcon(192, 'square'), 0, 0)).toBe(ICON_BG);
    expect(SPLASH_BG).toBe(game.themeColor);
    expect(hexAt(renderNativeAsset(200, 400, 'splash'), 0, 0)).toBe(game.themeColor);
  });

  it('shows the hall over a madder shield (art-direction → App icon)', () => {
    const scene = renderScene(0);
    const seen = new Set<string>();
    for (let y = 0; y < scene.h; y++)
      for (let x = 0; x < scene.w; x++) seen.add(hexAt(scene, x, y));
    // The shield's lit boards left of the roof, the thatch of the roof itself.
    expect(hexAt(scene, 7, 33)).toBe(MADDER.light);
    expect(seen.has(THATCH.base)).toBe(true);
    // Every corner is field: the shield is round.
    for (const [x, y] of [
      [0, 0],
      [63, 0],
      [0, 63],
      [63, 63],
    ] as const)
      expect(hexAt(scene, x, y)).toBe(ICON_BG);
  });

  it('maskable art is the square art inset by 10% per side', () => {
    const square = renderScene(0);
    const mask = renderScene(8);
    expect(square.w / mask.w).toBe(0.8);
    // The art's pixels land at the same place relative to the scene.
    for (const [x, y] of [
      [32, 20],
      [32, 44],
      [7, 33],
    ] as const) {
      expect(hexAt(mask, x + 8, y + 8)).toBe(hexAt(square, x, y));
      expect(hexAt(square, x, y)).not.toBe(ICON_BG);
    }
    // Nothing but backdrop in the corners a circular mask cuts off.
    expect(hexAt(mask, 2, 2)).toBe(ICON_BG);
  });

  it('integer scales stay crisp pixel art', () => {
    const scene = renderScene(0);
    const img = renderIcon(192, 'square');
    expect(hexAt(img, 3 * 32 + 2, 3 * 20 + 2)).toBe(hexAt(scene, 32, 20));
  });

  it('encodes a valid, deterministic PNG', () => {
    const img = renderIcon(48, 'square');
    const a = encodePng(img);
    expect(a.equals(encodePng(img))).toBe(true);
    expect(pngSize(a)).toEqual({ w: 48, h: 48 });
    // IDAT holds filter byte + RGBA rows.
    const len = a.readUInt32BE(33);
    expect(a.toString('ascii', 37, 41)).toBe('IDAT');
    const raw = inflateSync(a.subarray(41, 41 + len));
    expect(raw.length).toBe((48 * 4 + 1) * 48);
    expect([...raw.subarray(1, 5)]).toEqual([...img.data.subarray(0, 4)]);
  });
});

describe('identity', () => {
  it('package.json, capacitor.config.ts and game.config.json agree', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { name: string };
    const cap = readFileSync('capacitor.config.ts', 'utf8');
    expect(pkg.name).toBe(game.slug);
    expect(cap).toContain(`appId: '${game.bundleId}'`);
    expect(cap).toContain(`appName: '${game.name}'`);
    expect(cap).toContain(`backgroundColor: '${game.themeColor}'`);
    expect(game.site.endsWith(`/${game.slug}/`)).toBe(true);
  });

  it('the theme colour is the ink of the palette, everywhere', () => {
    expect(game.themeColor).toBe('#382818');
    for (const file of ['index.html', 'public/manifest.webmanifest', 'capacitor.config.ts']) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).toContain(game.themeColor);
      expect(text, file).not.toContain('#0d0221');
    }
  });

  it('keeps the Apple team id out of the repo', () => {
    // Game repos are public. The team id lives in .env.local (APPLE_TEAM_ID).
    expect(Object.keys(game)).not.toContain('appleTeamId');
  });
});

describe('PWA manifest', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
    name: string;
    short_name: string;
    description: string;
    display_override: string[];
    start_url: string;
    scope: string;
    display: string;
    orientation: string;
    background_color: string;
    theme_color: string;
    icons: { src: string; sizes: string; purpose: string }[];
  };

  it('describes a portrait standalone app on the theme color', () => {
    expect(manifest.name).toBe(game.name);
    expect(manifest.short_name).toBe(game.name);
    expect(manifest.description.length).toBeGreaterThan(20);
    expect(manifest.description).not.toMatch(/arcade game/i);
    // Fullscreen where the browser offers it, standalone otherwise.
    expect(manifest.display).toBe('standalone');
    expect(manifest.display_override).toEqual(['fullscreen', 'standalone']);
    expect(manifest.orientation).toBe('portrait');
    expect(manifest.background_color).toBe(game.themeColor);
    expect(manifest.theme_color).toBe(game.themeColor);
  });

  it('uses relative URLs so it works under any Pages path', () => {
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    for (const path of STATIC_PRECACHE) expect(path).not.toMatch(/^\/|:\/\//);
  });

  it('every icon is generated at the declared size', () => {
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      const def = WEB_ICONS[icon.src];
      expect(def, icon.src).toBeDefined();
      expect(icon.sizes).toBe(`${def?.size}x${def?.size}`);
      expect(def?.style).toBe(icon.purpose === 'maskable' ? 'maskable' : 'square');
    }
  });

  it('index.html links the manifest and icons with relative URLs', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('<link rel="manifest" href="manifest.webmanifest" />');
    expect(html).toContain('href="icons/apple-touch-icon.png"');
    expect(html).toContain(`<meta name="theme-color" content="${game.themeColor}" />`);
    expect(html).toContain(`<title>${game.name}</title>`);
  });
});

describe('service worker precache', () => {
  const chunk = (
    fileName: string,
    name: string,
    isEntry: boolean,
    imports: string[],
    css?: string,
  ) =>
    ({
      type: 'chunk',
      fileName,
      name,
      isEntry,
      imports,
      viteMetadata: { importedCss: new Set(css ? [css] : []) },
    }) as unknown as Rollup.OutputChunk;

  it('lists the game entry, what it imports and its CSS, not the tool pages', () => {
    const bundle: Rollup.OutputBundle = {
      'assets/main-a.js': chunk(
        'assets/main-a.js',
        'main',
        true,
        ['assets/shared-b.js'],
        'assets/main-c.css',
      ),
      'assets/shared-b.js': chunk('assets/shared-b.js', 'shared', false, []),
      'assets/gallery-d.js': chunk('assets/gallery-d.js', 'gallery', true, ['assets/shared-b.js']),
      'assets/lazy-e.js': chunk('assets/lazy-e.js', 'lazy', false, []),
    };
    expect(entryFiles(bundle, 'main')).toEqual([
      'assets/main-a.js',
      'assets/main-c.css',
      'assets/shared-b.js',
    ]);
    expect(() => entryFiles(bundle, 'nope')).toThrow();
  });

  // After `npm run build`: the list the worker was given is exactly what the game needs
  // from dist/. Skipped on a clean checkout (CI tests before it builds).
  it.skipIf(!existsSync('dist/sw.js'))('matches dist/', () => {
    const sw = readFileSync('dist/sw.js', 'utf8');
    const m = /^self\.__PRECACHE = (\{.*\});$/m.exec(sw);
    if (!m) throw new Error('dist/sw.js has no precache list');
    const { version, files } = JSON.parse(m[1] as string) as { version: string; files: string[] };
    expect(version).toMatch(/^[0-9a-f]{12}$/);
    expect(new Set(files).size).toBe(files.length);
    for (const path of files) {
      expect(path, path).not.toMatch(/^\/|:\/\//);
      if (path !== './') expect(existsSync(`dist/${path}`), path).toBe(true);
    }
    for (const path of STATIC_PRECACHE) expect(files).toContain(path);
    // Every script and stylesheet index.html loads is precached, so it boots offline.
    const html = readFileSync('dist/index.html', 'utf8');
    const loaded = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map((x) => x[1]);
    expect(loaded.length).toBeGreaterThan(0);
    for (const path of loaded) expect(files, path).toContain(path);
    expect(html).not.toMatch(/(?:src|href)="\//);
    // The dev tool pages ship in dist/ but are not precached.
    expect(readdirSync('dist/tools').length).toBeGreaterThan(0);
    expect(files.some((p) => p.startsWith('tools/'))).toBe(false);
  });
});

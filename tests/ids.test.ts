import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import '../src/art';
import '../src/gfx/ui';
import { SFX_IDS, SONG_IDS } from '../src/audio';
import { hasSprite } from '../src/gfx/sprite';
import { EVENT_TYPES } from './sim/harness';

// Modules are written apart, in parallel, and only agree on ids by convention: an
// sfx, song or sprite id that nothing defines fails silently at run time. This reads
// the source. When a ticket adds a sprite id prefix, add it to SPRITE_PREFIXES.

const SPRITE_PREFIXES = ['icon', 'ui', 'fx', 'bld', 'tile', 'folk', 'hero', 'foe', 'lair'];
// Prefixes whose sprites the content tables already name but the art tickets have not
// drawn yet. The art ticket that draws a family removes its prefix from this list.
const UNDRAWN_PREFIXES = ['bld', 'tile', 'folk', 'hero', 'foe', 'lair'];
// Sfx ids from docs/design.md → Audio that the sim already emits but whose presets the
// audio ticket has not made yet. The audio ticket deletes this list.
const UNMADE_SFX = ['coins', 'folk_arrive', 'folk_leave', 'house_up', 'house_down'];

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

const FILES = sources('src').map((path) => ({ path, text: readFileSync(path, 'utf8') }));
const ALL = FILES.map((f) => f.text).join('\n');

function matches(re: RegExp, text = ALL): string[] {
  return [...text.matchAll(re)].map((m) => m[1] as string);
}

describe('id audit', () => {
  const events = FILES.find((f) => f.path.endsWith(join('engine', 'events.ts')))!.text;
  const body = events.slice(events.indexOf('export interface GameEvents'));
  const keys = matches(/^ {2}([a-zA-Z]+): /gm, body.slice(0, body.indexOf('\n}\n')));

  // Features land in waves, so most events have no emitter or no listener yet. The
  // integration ticket restores this check (every key emitted and heard, with the
  // deliberate exceptions listed by name).
  it.todo('every event in GameEvents has an emitter and a listener');

  it('the sim harness logs every event', () => {
    expect([...EVENT_TYPES].sort()).toEqual([...keys].sort());
  });

  it('every sfx id emitted has a preset', () => {
    const used = new Set([
      ...matches(/emit\(\s*'sfx',\s*\{\s*id:\s*'([a-z_]+)'/g),
      // `cond ? 'a' : 'b'` forms and the menus' helper.
      ...matches(/emit\(\s*'sfx',\s*\{\s*id:[^}]*?\?\s*'([a-z_]+)'/g),
      ...matches(/emit\(\s*'sfx',\s*\{\s*id:[^}]*?:\s*'([a-z_]+)'/g),
      ...matches(/\bsfx\('([a-z_]+)'\)/g),
      ...matches(/\bplaySfx\('([a-z_]+)'/g),
    ]);
    const known = new Set<string>([...SFX_IDS, ...UNMADE_SFX]);
    expect([...used].filter((id) => !known.has(id))).toEqual([]);
  });

  // The presets landed with the audio ticket (T07); their emitters arrive with each
  // feature ticket. The integration ticket (T20) restores this half:
  //   expect(SFX_IDS.filter((id) => !used.has(id))).toEqual([]);
  it.todo('every sfx preset is used somewhere in src');

  it('every song requested exists', () => {
    const asked = new Set([
      ...matches(/emit\(\s*'songRequested',\s*\{\s*id:\s*'([a-z0-9_]+)'/g),
      ...matches(/\bplaySong\('([a-z0-9_]+)'/g),
      ...matches(/\bfadeTo\('([a-z0-9_]+)'/g),
    ]);
    expect(asked.size).toBeGreaterThan(0);
    expect([...asked].filter((id) => !SONG_IDS.includes(id))).toEqual([]);
  });

  it('every sprite id named in the source is defined', () => {
    const re = new RegExp(`'((?:${SPRITE_PREFIXES.join('|')})_[a-z0-9_]+)'`, 'g');
    const ids = new Set(matches(re));
    expect(ids.size).toBeGreaterThan(0);
    // Anything that looks like a sprite id is either a sprite or a sound.
    const sounds = new Set<string>(SFX_IDS);
    const undrawn = (id: string): boolean => UNDRAWN_PREFIXES.some((p) => id.startsWith(`${p}_`));
    expect([...ids].filter((id) => !hasSprite(id) && !sounds.has(id) && !undrawn(id))).toEqual([]);
  });
});

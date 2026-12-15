import { describe, expect, it } from 'vitest';
import { createGame } from '../../game/game';
import { FOE_KINDS, type FoeKind, type Season } from '../../sim/types';
import { createWorld, type World } from '../../sim/world';
import { fxModule } from './index';
import { MusicCues, isFrayKind, musicFor } from './music';

function rig(): { w: World; m: MusicCues; songs: string[] } {
  const w = createWorld({ seed: 'music' });
  const m = new MusicCues();
  m.attach(w);
  const songs: string[] = [];
  w.events.on('songRequested', (e) => songs.push(e.id));
  return { w, m, songs };
}

const season = (w: World, s: Season, year = 1): void =>
  w.events.emit('seasonChanged', { year, season: s });
const spawn = (w: World, id: number, kind: FoeKind): void =>
  w.events.emit('foeSpawned', { id, kind, x: 0, y: 0 });
const die = (w: World, id: number, kind: FoeKind): void =>
  w.events.emit('foeDied', { id, kind, x: 0, y: 0, byHero: 0, xp: 1 });
const flee = (w: World, id: number, kind: FoeKind): void =>
  w.events.emit('foeFled', { id, kind, loot: 0 });

describe('music cues', () => {
  it('the fray is for raiders, ettins and every terror', () => {
    expect(FOE_KINDS.filter(isFrayKind)).toEqual([
      'raider',
      'ettin',
      'greyback',
      'barrowking',
      'skarde',
      'grumgrim',
      'hrimfang',
    ]);
  });

  it('hearth from spring to autumn, frost in winter, asked for only on a change', () => {
    const { w, m, songs } = rig();
    expect(m.song).toBe('');
    season(w, 0);
    season(w, 1);
    season(w, 2);
    expect(songs).toEqual(['hearth']);
    season(w, 3);
    expect(songs).toEqual(['hearth', 'frost']);
    season(w, 0, 2);
    expect(songs).toEqual(['hearth', 'frost', 'hearth']);
  });

  it('wolves and wights do not start the fray', () => {
    const { w, songs } = rig();
    season(w, 0);
    spawn(w, 1, 'wolf');
    spawn(w, 2, 'wight');
    die(w, 1, 'wolf');
    flee(w, 2, 'wight');
    expect(songs).toEqual(['hearth']);
  });

  it('an interleaved raid: fray until the last raider is dead or gone', () => {
    const { w, m, songs } = rig();
    season(w, 1);
    spawn(w, 10, 'raider');
    spawn(w, 11, 'raider');
    spawn(w, 12, 'wolf');
    expect(songs).toEqual(['hearth', 'fray']);
    die(w, 10, 'raider');
    spawn(w, 13, 'ettin');
    die(w, 12, 'wolf');
    flee(w, 11, 'raider');
    expect(m.fighting).toBe(1);
    expect(songs).toEqual(['hearth', 'fray']);
    spawn(w, 14, 'raider');
    die(w, 13, 'ettin');
    expect(songs).toEqual(['hearth', 'fray']);
    flee(w, 14, 'raider');
    expect(m.fighting).toBe(0);
    expect(songs).toEqual(['hearth', 'fray', 'hearth']);
  });

  it('the season turning mid-fight waits for the fight to end', () => {
    const { w, songs } = rig();
    season(w, 2);
    spawn(w, 10, 'raider');
    season(w, 3);
    expect(songs).toEqual(['hearth', 'fray']);
    die(w, 10, 'raider');
    expect(songs).toEqual(['hearth', 'fray', 'frost']);
  });

  it('a terror: announced and spawned counts once, and its death ends the fray', () => {
    const { w, m, songs } = rig();
    season(w, 3, 5);
    spawn(w, 40, 'greyback');
    w.events.emit('terrorArrived', { id: 40, kind: 'greyback' });
    // Its pack are only wolves.
    spawn(w, 41, 'wolf');
    spawn(w, 42, 'wolf');
    expect(m.fighting).toBe(1);
    expect(songs).toEqual(['frost', 'fray']);
    die(w, 41, 'wolf');
    expect(songs).toEqual(['frost', 'fray']);
    die(w, 40, 'greyback');
    w.events.emit('terrorSlain', { kind: 'greyback', byHero: 0 });
    expect(songs).toEqual(['frost', 'fray', 'frost']);
  });

  it('a terror announced without a spawn event still starts the fray', () => {
    const { w, songs } = rig();
    season(w, 3, 5);
    w.events.emit('terrorArrived', { id: 40, kind: 'hrimfang' });
    expect(songs).toEqual(['frost', 'fray']);
    flee(w, 40, 'hrimfang');
    expect(songs).toEqual(['frost', 'fray', 'frost']);
  });

  it('a death heard twice, or of a foe never seen, changes nothing', () => {
    const { w, m, songs } = rig();
    season(w, 0);
    spawn(w, 10, 'raider');
    spawn(w, 11, 'raider');
    die(w, 10, 'raider');
    die(w, 10, 'raider');
    die(w, 99, 'raider');
    expect(m.fighting).toBe(1);
    expect(songs).toEqual(['hearth', 'fray']);
  });

  it('runOver: the theme, and nothing after it', () => {
    const { w, songs } = rig();
    season(w, 0);
    spawn(w, 10, 'raider');
    w.events.emit('runOver', { victory: false });
    die(w, 10, 'raider');
    season(w, 3);
    expect(songs).toEqual(['hearth', 'fray', 'theme']);
  });

  it('more raiders than the table holds never throws and still ends', () => {
    const { w, m, songs } = rig();
    season(w, 0);
    for (let id = 1; id <= 100; id++) spawn(w, id, 'raider');
    for (let id = 1; id <= 100; id++) die(w, id, 'raider');
    expect(m.fighting).toBe(0);
    expect(songs).toEqual(['hearth', 'fray', 'hearth']);
  });

  it('detach stops listening', () => {
    const { w, m, songs } = rig();
    m.detach();
    season(w, 0);
    expect(songs).toEqual([]);
  });

  it('fxModule wires one to each world', () => {
    const g = createGame({ seed: 'music', modules: [fxModule] });
    const songs: string[] = [];
    g.world.events.on('songRequested', (e) => songs.push(e.id));
    expect(musicFor(g.world)).toBeDefined();
    expect(musicFor(createWorld())).toBeUndefined();
    season(g.world, 3);
    expect(songs).toEqual(['frost']);
  });
});

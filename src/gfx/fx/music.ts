import { FOES, MAX_FOES } from '../../content/foes';
import type { GameEvents } from '../../engine/events';
import type { EntityId, FoeKind } from '../../sim/types';
import type { World } from '../../sim/world';

export type SongCue = 'theme' | 'hearth' | 'frost' | 'fray';

/** The foes the fighting song plays for: raiders, ettins and every terror. */
export function isFrayKind(kind: FoeKind): boolean {
  return kind === 'raider' || kind === 'ettin' || FOES[kind].terror === true;
}

/**
 * Which song should be playing. Listens only: `hearth` from spring to autumn, `frost`
 * in winter, `fray` while a raider, an ettin or a terror is on the map, `theme` once
 * the reign is over. Asks for a song only when the answer changes.
 */
export class MusicCues {
  /** The song last asked for ('' before the reign's first season). */
  song: SongCue | '' = '';
  private winter = false;
  private begun = false;
  private over = false;
  // The foes being fought, by id: a foe that arrives twice (spawned, then announced as the
  // terror) or leaves twice still counts once.
  private readonly ids = new Int32Array(MAX_FOES);
  private n = 0;
  private offs: (() => void)[] = [];
  private w: World | null = null;

  /** Foes the fray is playing for. */
  get fighting(): number {
    return this.n;
  }

  attach(w: World): () => void {
    this.detach();
    this.w = w;
    const ev = w.events;
    this.offs = [
      ev.on('seasonChanged', this.onSeason),
      ev.on('foeSpawned', this.onSpawned),
      ev.on('terrorArrived', this.onTerror),
      ev.on('foeDied', this.onGone),
      ev.on('foeFled', this.onGone),
      ev.on('runOver', this.onOver),
      ev.on('runStarted', this.onStarted),
    ];
    return () => this.detach();
  }

  detach(): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.w = null;
  }

  private add(id: EntityId): void {
    for (let i = 0; i < this.n; i++) if (this.ids[i] === id) return;
    if (this.n < this.ids.length) this.ids[this.n++] = id;
  }

  private remove(id: EntityId): void {
    for (let i = 0; i < this.n; i++) {
      if (this.ids[i] !== id) continue;
      this.ids[i] = this.ids[--this.n] as number;
      return;
    }
  }

  private sync(): void {
    const want: SongCue | '' = this.over
      ? 'theme'
      : !this.begun
        ? ''
        : this.n > 0
          ? 'fray'
          : this.winter
            ? 'frost'
            : 'hearth';
    if (want === this.song || want === '' || !this.w) return;
    this.song = want;
    const ev = this.w.events;
    // Written out one by one so the id audit can read which songs are asked for.
    if (want === 'theme') ev.emit('songRequested', { id: 'theme' });
    else if (want === 'fray') ev.emit('songRequested', { id: 'fray' });
    else if (want === 'frost') ev.emit('songRequested', { id: 'frost' });
    else ev.emit('songRequested', { id: 'hearth' });
  }

  private readonly onSeason = (e: GameEvents['seasonChanged']): void => {
    this.begun = true;
    this.winter = e.season === 3;
    this.sync();
  };

  private readonly onSpawned = (e: GameEvents['foeSpawned']): void => {
    if (!isFrayKind(e.kind)) return;
    this.add(e.id);
    this.sync();
  };

  private readonly onTerror = (e: GameEvents['terrorArrived']): void => {
    this.add(e.id);
    this.sync();
  };

  private readonly onGone = (e: GameEvents['foeDied'] | GameEvents['foeFled']): void => {
    this.remove(e.id);
    this.sync();
  };

  /** A reign joined part-way (`?t=`): the audio was not listening while it was skipped to. */
  private readonly onStarted = (e: GameEvents['runStarted']): void => {
    if (e.time <= 0 || this.song === '') return;
    const song = this.song;
    this.song = '';
    this.sync();
    if (this.song === '') this.song = song;
  };

  private readonly onOver = (): void => {
    this.over = true;
    this.sync();
  };
}

// One per world, like the Fx itself.
const cues = new WeakMap<World, MusicCues>();

export function initMusic(w: World): MusicCues {
  const m = new MusicCues();
  m.attach(w);
  cues.set(w, m);
  return m;
}

/** The music cues attached to a world by `fxModule.init`, if any. */
export function musicFor(w: World): MusicCues | undefined {
  return cues.get(w);
}

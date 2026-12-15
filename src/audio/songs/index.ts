import type { SongDef } from '../song';
import { fray } from './fray';
import { frost } from './frost';
import { hearth } from './hearth';
import { theme } from './theme';

/** Every song, by id. Add a file per song and register it here. */
export const SONGS: Record<string, SongDef> = { theme, hearth, frost, fray };
export const SONG_IDS = Object.keys(SONGS);

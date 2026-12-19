// What the menu screens show, worked out from a save as plain data. No drawing, no audio,
// so these run in headless tests; the scenes only lay the results out.
import { HEIRLOOMS } from '../content/heirlooms';
import { SHIRES } from '../content/shires';
import {
  heirloomsOwned,
  shireUnlocked,
  torcPoints,
  type HeroRecord,
  type SaveData,
  type Torc,
} from '../meta';
import { HEIRLOOM_IDS, SHIRE_IDS, type HeirloomId, type ShireId } from '../sim/types';
// Straight from the files, not `../ui`: its index pulls in audio and input.
import { wrapText } from '../ui/kit';
import { formatScore } from '../ui/results';

/** Characters of a banner's blurb per line, beside the thumbnail (blurbs are at most 34). */
export const BLURB_WRAP = 36;
/** Characters of an heirloom's gift per line. */
export const GIFT_WRAP = 36;
export const RECORDS_PER_PAGE = 8;

export interface ShireRow {
  id: ShireId;
  name: string;
  blurb: string[];
  locked: boolean;
  /** "Earn a torc in Meadowham" for a locked shire, else ''. */
  lockText: string;
  torc: Torc;
  /** "RENOWN 1,240", or "Not yet ruled". */
  best: string;
  ruled: boolean;
}

export function shireRows(save: Readonly<SaveData>): ShireRow[] {
  return SHIRE_IDS.map((id, i) => {
    const def = SHIRES[id];
    const p = save.progress.shires[id];
    const locked = !shireUnlocked(save, id);
    const prev = SHIRE_IDS[i - 1];
    return {
      id,
      name: def.name,
      blurb: wrapText(def.blurb, BLURB_WRAP),
      locked,
      lockText: locked && prev ? `Earn a torc in ${SHIRES[prev].name}` : '',
      torc: locked ? 0 : p.torc,
      best: p.reigns > 0 ? `RENOWN ${formatScore(p.renown)}` : 'Not yet ruled',
      ruled: p.reigns > 0,
    };
  });
}

export interface HeirloomRow {
  id: HeirloomId;
  name: string;
  gift: string[];
  owned: boolean;
  /** "OWNED" or "AT 7 TORCS". */
  status: string;
}

export interface HeirloomList {
  points: number;
  /** "7 TORC POINTS". */
  pointsText: string;
  rows: HeirloomRow[];
}

export function heirloomList(save: Readonly<SaveData>): HeirloomList {
  const points = torcPoints(save);
  const owned = heirloomsOwned(save);
  return {
    points,
    pointsText: `${points} TORC ${points === 1 ? 'POINT' : 'POINTS'}`,
    rows: HEIRLOOM_IDS.map((id) => {
      const def = HEIRLOOMS[id];
      const has = owned.includes(id);
      return {
        id,
        name: def.name,
        gift: wrapText(def.desc, GIFT_WRAP),
        owned: has,
        status: has ? 'OWNED' : `AT ${def.torcs} TORCS`,
      };
    }),
  };
}

export interface RecordRow {
  name: string;
  /** "7 kills". */
  kills: string;
  /** "Huscarl of Saltmere, year 4". */
  detail: string;
}

export interface RecordsPage {
  rows: RecordRow[];
  /** 0-based, clamped into range. */
  page: number;
  pages: number;
  hasPrev: boolean;
  hasNext: boolean;
  /** "2 / 4", or '' when everything fits one page. */
  label: string;
  /** Shown instead of rows when there are no records. */
  empty: string[];
}

export const NO_RECORDS: readonly string[] = ['No names yet.', 'Level a hero to three.'];

function recordRow(r: HeroRecord): RecordRow {
  const kind = r.kind.charAt(0).toUpperCase() + r.kind.slice(1);
  return {
    name: r.name,
    kills: `${r.kills} ${r.kills === 1 ? 'kill' : 'kills'}`,
    detail: `${kind} of ${r.shire === 'wyrdmark' ? 'the Wyrdmark' : SHIRES[r.shire].name}, year ${r.year}`,
  };
}

export function recordsPage(
  records: readonly HeroRecord[],
  page: number,
  perPage = RECORDS_PER_PAGE,
): RecordsPage {
  const pages = Math.max(1, Math.ceil(records.length / perPage));
  const p = Math.min(pages - 1, Math.max(0, Math.floor(page)));
  return {
    rows: records.slice(p * perPage, (p + 1) * perPage).map(recordRow),
    page: p,
    pages,
    hasPrev: p > 0,
    hasNext: p < pages - 1,
    label: pages > 1 ? `${p + 1} / ${pages}` : '',
    empty: records.length === 0 ? [...NO_RECORDS] : [],
  };
}

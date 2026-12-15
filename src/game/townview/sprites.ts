// Which sprite, which frame, which overlay: the pure rules of the town view. Every id is
// built once here, so drawing never concatenates strings.
import { BUILDINGS, BUILD_SECONDS } from '../../content/buildings';
import { FOES, LAIRS } from '../../content/foes';
import { HEROES } from '../../content/heroes';
import {
  BUILDING_KINDS,
  FOE_KINDS,
  HERO_KINDS,
  LAIR_KINDS,
  type Building,
  type BuildingKind,
  type FoeKind,
  type HeroKind,
  type LairKind,
  type Season,
} from '../../sim/types';

export const SITE_SPRITE = 'bld_site';
export const RUBBLE_SPRITE = 'bld_rubble';

/** A building is on fire below this share of its hp, and twice over below the second. */
export const FIRE_AT = 0.6;
export const FIRE_TWICE_AT = 0.3;

const WINTER: Season = 3;
// The field has no snow twin: its winter frame is the snow.
const NO_SNOW: ReadonlySet<BuildingKind> = new Set<BuildingKind>(['farm']);
const HIT_FOES: ReadonlySet<FoeKind> = new Set<FoeKind>(['raider', 'ettin', 'skarde', 'grumgrim']);

function record<K extends string, V>(keys: readonly K[], make: (k: K) => V): Record<K, V> {
  const out = {} as Record<K, V>;
  for (const k of keys) out[k] = make(k);
  return out;
}

// [level - 1][snow ? 1 : 0]
const BUILDING_IDS = record(BUILDING_KINDS, (kind) => {
  const base = BUILDINGS[kind].sprite;
  const levels = kind === 'cot' ? [base, `${base}_2`, `${base}_3`] : [base, base, base];
  return levels.map((id) => [id, NO_SNOW.has(kind) ? id : `${id}_snow`] as const);
});

/**
 * The sprite of a standing building. `season` is the one its row is drawn in this frame
 * (`seasonAtRow`), so roofs whiten as the sweep passes them.
 */
export function buildingSprite(
  kind: BuildingKind,
  level: number,
  season: Season,
  underConstruction: boolean,
): string {
  if (underConstruction) return SITE_SPRITE;
  const byLevel = BUILDING_IDS[kind];
  const pair = byLevel[Math.min(Math.max(level, 1), 3) - 1] as readonly [string, string];
  return pair[season === WINTER ? 1 : 0];
}

/**
 * The frame of a building's sprite: the field shows its season, the site its progress,
 * the hall's door and the smithy's forge glow (`glow` is the caller's flicker, 0 or 1).
 */
export function buildingFrame(b: Building, season: Season, working: boolean, glow: number): number {
  if (b.buildT > 0) return b.buildT > BUILD_SECONDS / 2 ? 0 : 1;
  if (b.kind === 'farm') return season;
  if (b.kind === 'hall') return glow;
  if (b.kind === 'smithy') return working ? glow : 0;
  return 0;
}

/** How many fires burn on a building with this much hp. */
export function fireCount(hp: number, maxHp: number): 0 | 1 | 2 {
  if (maxHp <= 0) return 0;
  const share = hp / maxHp;
  return share < FIRE_TWICE_AT ? 2 : share < FIRE_AT ? 1 : 0;
}

/** A finished workplace nobody came to. Not during the fyrd: then everyone is away, and it shows. */
export function showsZzz(b: Building, fyrd: boolean): boolean {
  return !fyrd && b.buildT <= 0 && BUILDINGS[b.kind].workers > 0 && b.staff === 0;
}

/** Hearth smoke: the hall always, a finished house when its row is in winter. */
export function showsSmoke(b: Building, season: Season): boolean {
  if (b.buildT > 0) return false;
  return b.kind === 'hall' || (b.kind === 'cot' && season === WINTER);
}

// [level - 1][hit ? 1 : 0]. The fyrd has no levels.
const HERO_IDS = record(HERO_KINDS, (kind) => {
  const base = HEROES[kind].sprite;
  const levels = kind === 'fyrd' ? [base, base, base] : [base, `${base}_2`, `${base}_3`];
  return levels.map((id) => [id, `${id}_hit`] as const);
});

export function heroSprite(kind: HeroKind, level: number, hit: boolean): string {
  const pair = HERO_IDS[kind][Math.min(Math.max(level, 1), 3) - 1] as readonly [string, string];
  return pair[hit ? 1 : 0];
}

const FOE_IDS = record(FOE_KINDS, (kind) => {
  const base = FOES[kind].sprite;
  return [base, HIT_FOES.has(kind) ? `${base}_hit` : base] as const;
});

export const HRIMFANG_PERCH = 'foe_hrimfang_perch';

/** Foes without a `_hit` sprite strike in their walk frames. */
export function foeSprite(kind: FoeKind, hit: boolean): string {
  return FOE_IDS[kind][hit ? 1 : 0];
}

export function foeHasHit(kind: FoeKind): boolean {
  return HIT_FOES.has(kind);
}

const LAIR_IDS = record(LAIR_KINDS, (kind) => {
  const base = LAIRS[kind].sprite;
  return [base, `${base}_cleared`] as const;
});

export function lairSprite(kind: LairKind, cleared: boolean): string {
  return LAIR_IDS[kind][cleared ? 1 : 0];
}

export const FOLK_SPRITES: readonly string[] = [
  'folk_man_a',
  'folk_woman_a',
  'folk_man_b',
  'folk_woman_b',
  'folk_man_c',
  'folk_woman_c',
];
export const MONK_SPRITE = 'folk_monk';

import type {
  BuildingKind,
  DoomId,
  EndCause,
  EntityId,
  FactionId,
  FoeKind,
  HeroKind,
  LairKind,
  RejectReason,
  Season,
} from '../sim/types';

type Listener<P> = (payload: P) => void;
type ListenerMap<E> = { [K in keyof E]?: Listener<E[K]>[] };

/**
 * Synchronous typed event bus. Listener arrays are copy-on-write, so `emit`
 * doesn't allocate and listeners may subscribe or unsubscribe mid-dispatch
 * (the change takes effect on the next emit).
 */
export class EventBus<E extends object> {
  private listeners: ListenerMap<E> = {};

  on<K extends keyof E>(type: K, fn: Listener<E[K]>): () => void {
    this.listeners[type] = [...(this.listeners[type] ?? []), fn];
    return () => this.off(type, fn);
  }

  off<K extends keyof E>(type: K, fn: Listener<E[K]>): void {
    const list = this.listeners[type];
    if (!list) return;
    const i = list.indexOf(fn);
    if (i < 0) return;
    this.listeners[type] = list.length === 1 ? undefined : list.filter((_, j) => j !== i);
  }

  emit<K extends keyof E>(type: K, payload: E[K]): void {
    const list = this.listeners[type];
    if (!list) return;
    for (let i = 0; i < list.length; i++) (list[i] as Listener<E[K]>)(payload);
  }

  /** Removes listeners for one event type, or all of them. */
  clear(type?: keyof E): void {
    if (type === undefined) this.listeners = {};
    else this.listeners[type] = undefined;
  }
}

/** Payload for events that carry no data; emit them with `{}`. */
export type NoPayload = Record<string, never>;

/**
 * Everything modules say to each other. Add events at the end; never change a payload.
 * Positions are playfield px; `tx, ty` are plots.
 */
export interface GameEvents {
  // --- Run flow ---
  /** A reign began (or was skipped to `time` seconds by a dev flag). */
  runStarted: { time: number };
  /** Renown was recounted and changed. `x, y` are unused (0). */
  scoreChanged: { score: number; delta: number; x: number; y: number };
  runOver: { victory: boolean };
  // --- Presentation ---
  songRequested: { id: string };
  /** `pitch` multiplies the preset's frequencies (1 = as written). */
  sfx: { id: string; x?: number; pitch?: number };
  shake: { mag: number; dur: number };
  hitstop: { dur: number };
  haptic: { kind: 'light' | 'medium' | 'heavy' };
  toast: { text: string };
  pauseRequested: NoPayload;
  // --- Calendar (calendar module) ---
  /** A new day began. Daily rules (production, eating, mood, houses) run on this. */
  dayPassed: { year: number; season: Season; day: number };
  /** A new season began (also emitted for spring of year 1 at the start of the reign). */
  seasonChanged: { year: number; season: Season };
  // --- Building (commands / works modules) ---
  buildingPlaced: { id: EntityId; kind: BuildingKind; tx: number; ty: number };
  buildingFinished: { id: EntityId; kind: BuildingKind; tx: number; ty: number };
  buildingRazed: { id: EntityId; kind: BuildingKind; tx: number; ty: number };
  /** A command did nothing. `tx, ty` are -1 when it had no plot. */
  commandRejected: { reason: RejectReason; tx: number; ty: number };
  // --- Folk (folk module) ---
  /** A house bettered itself (to > from) or slid back. */
  houseChanged: { id: EntityId; tx: number; ty: number; from: number; to: number };
  folkArrived: { count: number };
  folkLeft: { count: number; cause: 'mood' | 'hunger' | 'slain' };
  tithePaid: { silver: number };
  /** Silent help: the abbey's grain cart. */
  almsArrived: { food: number };
  // --- Moot (moot module) ---
  petitionRaised: { id: string; faction: FactionId };
  petitionAnswered: { id: string; faction: FactionId; choice: 0 | 1 };
  promiseJudged: { id: string; faction: FactionId; kept: boolean };
  doomProclaimed: { id: DoomId };
  // --- Harm (sim/combat.ts, foes, heroes, towers) ---
  foeSpawned: { id: EntityId; kind: FoeKind; x: number; y: number };
  /** `byHero` is the killer's id, or 0 for a tower. */
  foeDied: { id: EntityId; kind: FoeKind; x: number; y: number; byHero: EntityId; xp: number };
  /** A foe left the map alive, carrying `loot`. */
  foeFled: { id: EntityId; kind: FoeKind; loot: number };
  /** A foe did its harm at a plot: a wolf stole, a wight haunted, a raider looted. */
  foeStruck: { kind: FoeKind; tx: number; ty: number; what: 'steal' | 'haunt' | 'loot' | 'smash' };
  hit: { x: number; y: number; dmg: number; on: 'foe' | 'hero' };
  /** An arrow or a frost breath from (x0, y0) to (x1, y1). Presentation only. */
  shot: { x0: number; y0: number; x1: number; y1: number; kind: 'arrow' | 'frost' };
  buildingDamaged: { id: EntityId; kind: BuildingKind; tx: number; ty: number; hp: number };
  buildingDestroyed: { id: EntityId; kind: BuildingKind; tx: number; ty: number };
  lairCleared: { id: EntityId; kind: LairKind; tx: number; ty: number; byHero: EntityId };
  heroArrived: { id: EntityId; kind: HeroKind; name: string };
  heroLeveled: { id: EntityId; kind: HeroKind; name: string; level: number };
  heroDied: { id: EntityId; kind: HeroKind; name: string; x: number; y: number };
  bountyPosted: { target: 'lair' | 'foe'; targetId: EntityId; silver: number };
  bountyPaid: { heroId: EntityId; name: string; silver: number };
  terrorArrived: { id: EntityId; kind: FoeKind };
  terrorSlain: { kind: FoeKind; byHero: EntityId };
  // --- Rules ---
  charterGoalMet: { index: number };
  /** The reign ended; `runOver` follows. */
  reignEnded: { cause: EndCause; victory: boolean; renown: number };
  /** A line for the chronicle strip. `tone` picks its colour and sound. */
  chronicle: { text: string; tone: 'good' | 'bad' | 'plain' };
  // --- 1.1: favor, oaths, errands ---
  /** A faction's favor crossed into another tier at a season turn or an effect. */
  favorTier: { faction: FactionId; tier: FavorTier; was: FavorTier };
  /** The spring oath sitting opened (`moot.oathOffer` holds the cards). */
  oathsOffered: { count: number };
  /** An offer was sworn (`id` is the template id), or none (`id` ''). */
  oathSworn: { id: string; faction: FactionId | null; renown: number };
  /** An oath (not a petition promise) was judged. `renown` is what it banked (negative when broken). */
  oathJudged: { id: string; faction: FactionId; kept: boolean; renown: number };
  errandStarted: { index: number };
  errandDone: { index: number };
  /** A building kind joined the drawer. */
  buildingUnlocked: { kind: BuildingKind };
}

/** Favor tiers, low to high (design.md → "Factions that matter"). */
export type FavorTier = 'bane' | 'none' | 'boon' | 'devoted';

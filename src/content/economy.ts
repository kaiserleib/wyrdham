// Every number the town's economy runs on. Rules: docs/design.md → "The economy".
export const CAL = {
  /** Seconds of run time per day, days per season, seasons per year, years per reign. */
  daySeconds: 1,
  daysPerSeason: 15,
  years: 5,
} as const;

/** Seconds in a season, a year and a whole reign. */
export const SEASON_SECONDS = CAL.daySeconds * CAL.daysPerSeason;
export const YEAR_SECONDS = SEASON_SECONDS * 4;
export const REIGN_SECONDS = YEAR_SECONDS * CAL.years;

export const ECON = {
  /** Food each head eats per day. */
  eatPerFolk: 0.1,
  /** Wood burned per day in winter: per house, and by the hall. */
  hearthPerHouse: 0.1,
  hearthHall: 0.2,
  /** Raze gives back this share of the wood cost. */
  razeRefund: 0.5,
  /** Farms: food per day fully staffed, the multiplier beside water (8 neighbours), by season. */
  farmFood: 0.8,
  farmWaterMul: 1.5,
  farmSeasonMul: [1, 1, 1, 0],
  /** Fisher: food per day, and the winter multiplier (ice). */
  fisherFood: 0.5,
  fisherWinterMul: 0.5,
  /** Woodcutter: wood per day per forest plot among its 8 neighbours, counted up to the cap. */
  woodPerForest: 0.25,
  woodForestCap: 4,
  /** Silent help: wood a day the folk glean while no woodcutter stands and the store can't pay for one. */
  gleanWood: 1,
  /** Alehouse: food it brews away per day when staffed. */
  aleFood: 0.1,
  /** Market: silver per day when staffed, and the tithe multiplier for houses in its range. */
  marketSilver: 0.2,
  marketTitheMul: 2,
  /** Tithe per house at the start of each season, by house level 1..3. */
  tithe: [1, 2, 4],
  /** Buildings mend this many hp per second once unhurt for `repairAfter` seconds. */
  repairPerSec: 1,
  repairAfter: 6,
} as const;

/** Houses: beds per level, and the days a change of level takes. Needs: design.md → "Houses". */
export const HOUSES = {
  names: ['Cot', 'Croft', 'Longhouse'],
  beds: [2, 4, 6],
  hp: [30, 40, 50],
  /** Beds the mead hall itself gives. */
  hallBeds: 6,
  upgradeDays: 5,
  downgradeDays: 8,
} as const;

export const FOLK = {
  /** Mood moves this many points per day toward its target. */
  moodStep: 2,
  moodStart: 60,
  /** Target = base + the parts below, clamped 0..100. */
  moodBase: 50,
  fed: 10,
  hungry: -30,
  /** Times the share of folk without a bed. */
  homeless: -20,
  /** Times the share of houses with a staffed alehouse / minster in range. */
  ale: 10,
  minster: 10,
  /** Per finished rune stone, up to the cap. */
  runestone: 5,
  runestoneCap: 2,
  /** No wood in winter. */
  cold: -15,
  /** Fear is 0..15, subtracted from the target; it fades by this much per day. */
  fearMax: 15,
  fearFade: 0.5,
  /** (Average faction favor − 50) / this is added to the target. */
  favorDivisor: 5,
  /** A newcomer every `arriveDays` while mood ≥ arriveMood and a bed is free (faster above `eagerMood`). */
  arriveMood: 50,
  arriveDays: 3,
  eagerMood: 75,
  eagerDays: 2,
  /** One leaves every `leaveDays` while mood < leaveMood; one more every `starveDays` with no food. */
  leaveMood: 25,
  leaveDays: 4,
  starveDays: 5,
  /** Never fewer than this while the hall stands (silent help). */
  floor: 2,
  /** Silent help: with no food in a winter of year ≤ almsLastYear, once per reign, this much grain arrives. */
  almsFood: 30,
  almsLastYear: 2,
} as const;

/** Faction favor: 0..100, starts at `start`. At or above `boon` / at or below `bane` the effect applies. */
export const FAVOR = {
  start: 50,
  boon: 70,
  bane: 25,
  /** ceorls: farm and fisher output multiplier at each tier. */
  ceorlsBoon: 1.2,
  ceorlsDevoted: 1.4,
  ceorlsBane: 0.75,
  /** thegns: hero, fyrd and tower damage multiplier; devoted heroes also heal this much faster. */
  thegnsBoon: 1.2,
  thegnsDevoted: 1.4,
  thegnsDevotedHeal: 2,
  /** thegns at bane: bounty price multiplier (and no fyrd will answer the call). */
  thegnsBanePrice: 2,
  /** monks: tithe multiplier at each tier; at bane the minster also no longer turns wights. */
  monksBoon: 1.25,
  monksDevoted: 1.5,
  monksBane: 0.75,
} as const;

/** Renown (the score) and torcs. Rules: design.md → "Renown and torcs". */
export const RENOWN = {
  perFolk: 10,
  croft: 10,
  longhouse: 25,
  perSilver: 0.5,
  charterGoal: 150,
  terrorSlain: 200,
  heroLevel: 20,
  lairCleared: 50,
  /** Per point of a faction's favor above `FAVOR.start`. */
  perFavor: 3,
  runestone: 40,
} as const;

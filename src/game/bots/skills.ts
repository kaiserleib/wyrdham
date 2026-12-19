/** Human-ish skill knobs, so balance runs play like a person would. */
export interface BotSkill {
  name: string;
  /** Ticks of reign time between orders. (A person thinks with the clock stopped, so this is not a reaction time.) */
  reactTicks: number;
  /** How a plot is chosen: the first that fits, the best of a few glanced at, or the best on the map. */
  place: 'first' | 'few' | 'best';
  /** Builds a woodcutter only once the wood has run out. */
  forgetsWood: boolean;
  /** Plans for the charter and for promises (silver kept back, the buildings they name). */
  plans: boolean;
  /** Seconds of reign before it thinks of defence (a hide, a tower). */
  defenceFrom: number;
  /** Puts silver on lairs. */
  clearsLairs: boolean;
  /** Knows the late tricks: a double tithe in the last winter, a lair cleared before it pays. */
  tricks: boolean;
  /**
   * The spring moot. `none`: never swears (balance experiments only). `whim`: none, or any
   * one of them. `safe`: the offer it is likeliest to keep, judged from how the town has
   * been growing. `best`: the dearest it can keep.
   */
  oaths: 'none' | 'whim' | 'safe' | 'best';
  /** Reads Wuffa's errand and works toward it when that costs little. */
  errands: boolean;
  /** Reads the factions' wants on the Charter sheet and sees to the cheap ones. */
  factions: boolean;
}

export const SKILLS = {
  novice: {
    name: 'novice',
    reactTicks: 240,
    place: 'first',
    forgetsWood: true,
    plans: false,
    defenceFrom: 150,
    clearsLairs: false,
    tricks: false,
    oaths: 'whim',
    errands: false,
    factions: false,
  },
  typical: {
    name: 'typical',
    reactTicks: 150,
    place: 'few',
    forgetsWood: false,
    plans: true,
    defenceFrom: 70,
    clearsLairs: true,
    tricks: false,
    oaths: 'safe',
    errands: true,
    factions: true,
  },
  expert: {
    name: 'expert',
    reactTicks: 30,
    place: 'best',
    forgetsWood: false,
    plans: true,
    defenceFrom: 40,
    clearsLairs: true,
    tricks: true,
    oaths: 'best',
    errands: true,
    factions: true,
  },
} as const satisfies Record<string, BotSkill>;

export type SkillId = keyof typeof SKILLS;

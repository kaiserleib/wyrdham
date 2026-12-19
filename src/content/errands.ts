import type { Errand } from '../sim/types';

/**
 * The errand chains of the first five shires (design.md → "Errands"). Meadowham's is the
 * tutorial. The later shires keep theirs beside their maps in `shires2.ts`.
 */
export const ERRANDS: {
  readonly meadowham: readonly Errand[];
  readonly barrowdown: readonly Errand[];
  readonly saltmere: readonly Errand[];
  readonly ettinmoor: readonly Errand[];
  readonly wyrmfell: readonly Errand[];
} = {
  meadowham: [],
  barrowdown: [],
  saltmere: [],
  ettinmoor: [],
  wyrmfell: [],
};

/** Errand numbers shared by every chain. */
export const ERRAND_RULES = {
  /** Days between one errand done and the next one starting. */
  gapDays: 1,
  /** A `hold` errand stops the calendar for at most this many seconds of play, so nothing can stall a reign. */
  holdMax: 30,
} as const;

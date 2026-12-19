// Counsel: old Wuffa, the steward, speaking on the strip. His six one-off hints of 1.0
// retired into the errands (design.md → "Errands"): he now says each errand's `say` line
// as it starts. A line too long for the strip is said in two showings.
import { measure } from '../../gfx/font';

/** What goes in front of Wuffa's line on the strip. */
export const HINT_PREFIX = 'WUFFA: ';
/** Px a counsel line may take in the main font (the strip, less its margins). */
export const COUNSEL_W = 230;

/**
 * Wuffa's line as the strip shows it: one showing if it fits, else two, broken at the
 * space nearest the middle that lets both halves fit. Allocates: call it when an errand
 * starts, not per tick.
 */
export function counselLines(say: string): string[] {
  const whole = HINT_PREFIX + say;
  if (measure(whole) <= COUNSEL_W) return [whole];
  const mid = whole.length / 2;
  let best = -1;
  for (let i = HINT_PREFIX.length; i < whole.length; i++) {
    if (whole[i] !== ' ') continue;
    if (measure(whole.slice(0, i)) > COUNSEL_W || measure(whole.slice(i + 1)) > COUNSEL_W) continue;
    if (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) best = i;
  }
  return best < 0 ? [whole] : [whole.slice(0, best), whole.slice(best + 1)];
}

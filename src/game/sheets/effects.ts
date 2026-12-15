// An `Effect` in a few words, for the petition sheet's buttons.
import type { Effect } from '../../sim/types';

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

/**
 * The parts of an effect, stores first ("-20 food"), then favor ("ceorls +10"), then
 * mood ("mood +5"). `promise` adds the oath an option swears.
 */
export function effectParts(e: Effect, promise = false): string[] {
  const out: string[] = [];
  if (e.food) out.push(`${signed(e.food)} food`);
  if (e.wood) out.push(`${signed(e.wood)} wood`);
  if (e.silver) out.push(`${signed(e.silver)} silver`);
  if (e.ceorls) out.push(`ceorls ${signed(e.ceorls)}`);
  if (e.thegns) out.push(`thegns ${signed(e.thegns)}`);
  if (e.monks) out.push(`monks ${signed(e.monks)}`);
  if (e.mood) out.push(`mood ${signed(e.mood)}`);
  if (promise) out.push('an oath');
  return out;
}

/** One line: "-20 food, ceorls +10". An effect that does nothing is "No change". */
export function effectSummary(e: Effect, promise = false): string {
  const parts = effectParts(e, promise);
  return parts.length > 0 ? parts.join(', ') : 'No change';
}

/**
 * The summary broken into lines no wider than `maxW` px, never inside a part.
 * `measure` is the font's.
 */
export function effectLines(
  e: Effect,
  promise: boolean,
  maxW: number,
  measure: (s: string) => number,
): string[] {
  const parts = effectParts(e, promise);
  if (parts.length === 0) return ['No change'];
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] + (i < parts.length - 1 ? ',' : '');
    const next = line ? `${line} ${part}` : part;
    if (line && measure(next) > maxW) {
      lines.push(line);
      line = part;
    } else {
      line = next;
    }
  }
  lines.push(line);
  return lines;
}

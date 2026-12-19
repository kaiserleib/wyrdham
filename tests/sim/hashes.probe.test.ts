// `HASHES=<file> npx vitest run tests/sim/hashes.probe.test.ts`: writes every bot run's hash
// (shire × player × seed) as JSON, to compare before and after a change to shared systems.
// HASH_SHIRES narrows it (comma list).
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { SHIRE_IDS, type ShireId } from '../../src/sim/types';
import { allRows } from './table';

it.skipIf(!process.env.HASHES)('writes run hashes', { timeout: 600000 }, () => {
  const shires = (process.env.HASH_SHIRES?.split(',') as ShireId[] | undefined) ?? SHIRE_IDS;
  const out: Record<string, string> = {};
  for (const r of allRows(shires)) {
    r.runs.forEach((run, i) => (out[`${r.shire}:${r.player}:s${i + 1}`] = run.hash));
  }
  writeFileSync(process.env.HASHES as string, JSON.stringify(out, null, 1));
});

// `HASHES=<file> npx vitest run tests/sim/hashes.probe.test.ts`: writes every bot run's hash
// (shire × player × seed) as JSON, to compare before and after a change to shared systems.
// HASH_SHIRES narrows it (comma list).
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { allRows, REALMS, type RealmKey } from './table';

it.skipIf(!process.env.HASHES)('writes run hashes', { timeout: 600000 }, () => {
  const shires = (process.env.HASH_SHIRES?.split(',') as RealmKey[] | undefined) ?? REALMS;
  const out: Record<string, string> = {};
  for (const r of allRows(shires)) {
    r.runs.forEach((run, i) => (out[`${r.shire}:${r.player}:s${i + 1}`] = run.hash));
  }
  writeFileSync(process.env.HASHES as string, JSON.stringify(out, null, 1));
});

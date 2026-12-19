// `TRACE=meadowham:s1:expert npx vitest run tests/sim/trace.probe.test.ts --reporter=verbose`
import { it } from 'vitest';
import type { BotSkill } from './bots';
import { playReign, type PlayerId, type RealmKey } from './table';

it.skipIf(!process.env.TRACE)('traces one reign', { timeout: 600000 }, () => {
  const [shire, seed, player] = (process.env.TRACE ?? '').split(':') as [
    RealmKey,
    string,
    PlayerId,
  ];
  const every = Number(process.env.EVERY ?? 15);
  let next = 0;
  const lines: string[] = [];
  const run = playReign(shire, seed, player, {
    noErrands: !!process.env.NO_ERRANDS,
    skill: process.env.SKILL ? (JSON.parse(process.env.SKILL) as Partial<BotSkill>) : undefined,
    onTick(w) {
      if (w.run.time < next) return;
      next += every;
      const n: Record<string, number> = {};
      for (const b of w.buildings) {
        const k = b.kind === 'cot' ? `cot${b.level}` : b.kind;
        n[k] = (n[k] ?? 0) + 1;
      }
      const t = w.town;
      const heroes = w.heroes.items
        .filter((h) => h.active)
        .map((h) => `${h.kind[0]}${h.level}:${Math.round(h.hp)}`);
      const foes = w.foes.items
        .filter((f) => f.active)
        .map((f) => f.kind.slice(0, 3))
        .join(',');
      lines.push(
        `t${Math.round(w.run.time)} y${w.cal.year}s${w.cal.season} folk ${t.folk}/${t.beds} food ${Math.round(t.food)} wood ${Math.round(t.wood)} silver ${Math.round(t.silver)} mood ${Math.round(t.mood)}→${Math.round(t.moodTarget)} jobs ${t.working}/${t.jobs} hall ${Math.round(w.buildings[0]?.hp ?? 0)} | ${Object.entries(
          n,
        )
          .map(([k, v]) => `${k}×${v}`)
          .join(
            ' ',
          )} | ${heroes.join(' ')} | ${foes} | lairs ${w.lairsCleared} | favor ${Math.round(t.favor.ceorls)}/${Math.round(t.favor.thegns)}/${Math.round(t.favor.monks)} | errand ${w.errand.index} oaths ${w.moot.promises.length} R${w.run.score}`,
      );
    },
  });
  const ev = process.env.EVENTS?.split(',') ?? [];
  const evs = run.events
    .filter((e) => ev.includes(e.type))
    .map((e) => `  ${(e.tick / 60).toFixed(0)} ${e.type} ${e.data}`);
  console.log(
    '\n' +
      lines.join('\n') +
      '\n' +
      evs.join('\n') +
      '\n' +
      JSON.stringify(run.result) +
      JSON.stringify(run.stats),
  );
});

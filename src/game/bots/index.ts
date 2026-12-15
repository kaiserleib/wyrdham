// Bots: players made of code. A bot plays the way the play UI does, by calling
// `issue(world, cmd)`. They live under `src` because the dev jump (`?t=`) plays one
// before the first frame; tests, the autopilot and ad capture load them through
// `tests/sim/bots.ts`. No Node, Vitest or DOM imports here.
export { SKILLS, type BotSkill, type SkillId } from './skills';
export { godBot, idleBot, reeveBot, type Bot } from './reeve';

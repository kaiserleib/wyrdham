import { fxModule } from '../gfx/fx';
import { inputModule } from '../input';
import { calendarModule } from './calendar';
import { commandsModule } from './commands';
import { directorModule } from './director';
import { errandsModule } from './errands';
import { favorModule } from './favor';
import { foesModule } from './foes';
import { folkModule } from './folk';
import { heroesModule } from './heroes';
import { landModule } from './land';
import type { GameModule } from './module';
import { mootModule } from './moot';
import { playuiModule } from './playui';
import { rulesModule } from './rules';
import { sheetsModule } from './sheets';
import { terrorsModule } from './terrors';
import { towersModule } from './towers';
import { townviewModule } from './townview';
import { worksModule } from './works';

/**
 * The simulation, in system order (docs/tech-stack.md → "Modules"). Headless runs
 * (tests, bots) use exactly these. Every feature folder is already listed: a ticket
 * fills its folder in and never edits this file.
 */
export const SIM_MODULES: readonly GameModule[] = [
  commandsModule,
  calendarModule,
  worksModule,
  folkModule,
  favorModule,
  mootModule,
  errandsModule,
  directorModule,
  foesModule,
  terrorsModule,
  heroesModule,
  towersModule,
  rulesModule,
];

/** The game as played: input first, presentation after the sim. */
export const MODULES: readonly GameModule[] = [
  inputModule,
  ...SIM_MODULES,
  landModule,
  townviewModule,
  fxModule,
  playuiModule,
  sheetsModule,
];

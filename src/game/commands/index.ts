import { drainCommands } from '../../sim/commands';
import type { GameModule } from '../module';

// First in the order, and it runs while a petition is pending: the answer is a command.
// The handlers live in the modules that own each command type (`onCommand` in their init).
export const commandsModule: GameModule = {
  name: 'commands',
  systems: [
    {
      name: 'commands',
      whileFrozen: true,
      update(w) {
        drainCommands(w);
      },
    },
  ],
};

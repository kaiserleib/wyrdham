// The order queue. The UI and the bots `issue()` commands; each module registers a
// handler for the command types it owns in its `init`; the commands system (first in
// the order, and running even while a petition is pending) drains the queue once a tick.
import type { Command } from './types';
import type { World } from './world';

type Handler<T extends Command['type']> = (w: World, cmd: Extract<Command, { type: T }>) => void;
type AnyHandler = (w: World, cmd: Command) => void;

const handlers = new WeakMap<World, Map<Command['type'], AnyHandler>>();

/** One handler per command type per world; a second registration replaces the first. */
export function onCommand<T extends Command['type']>(w: World, type: T, fn: Handler<T>): void {
  let map = handlers.get(w);
  if (!map) {
    map = new Map();
    handlers.set(w, map);
  }
  map.set(type, fn as AnyHandler);
}

/** Runs every queued command in order and empties the queue. Unhandled types are dropped. */
export function drainCommands(w: World): void {
  if (w.commands.length === 0) return;
  const map = handlers.get(w);
  // Handlers may issue follow-up commands; those wait for the next tick.
  const batch = w.commands.splice(0, w.commands.length);
  for (let i = 0; i < batch.length; i++) {
    const cmd = batch[i] as Command;
    map?.get(cmd.type)?.(w, cmd);
  }
}

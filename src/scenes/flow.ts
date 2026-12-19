// Scene routing. Scenes call these instead of importing each other, and main.ts hands
// over the SceneManager once at boot.
import type { SceneManager } from '../engine/scene';
import type { ReignSummary } from '../game/rules';
import type { ReignResult } from '../meta';
import { BootScene } from './BootScene';
import { GameScene, type GameSceneData } from './GameScene';
import { HeirloomsScene } from './HeirloomsScene';
import { PauseOverlay } from './PauseOverlay';
import { RecordsScene } from './RecordsScene';
import { ResultsOverlay } from './ResultsOverlay';
import { SettingsOverlay } from './SettingsOverlay';
import { ShireScene } from './ShireScene';
import { TitleScene } from './TitleScene';
import { WyrdScene } from './WyrdScene';

export interface ResultsData {
  /** What RULE AGAIN launches. */
  launch: GameSceneData;
  /** The reign as it ended (`summary(w)`). */
  summary: ReignSummary;
  /** What it earned (`recordReign`). */
  result: ReignResult;
}

let sm: SceneManager | null = null;

export function initFlow(scenes: SceneManager): void {
  sm = scenes;
}

function scenes(): SceneManager {
  if (!sm) throw new Error('initFlow() has not been called');
  return sm;
}

export const flow = {
  boot: (): void => scenes().replace(new BootScene()),
  title: (): void => scenes().replace(new TitleScene()),
  shires: (): void => scenes().replace(new ShireScene()),
  heirlooms: (): void => scenes().replace(new HeirloomsScene()),
  /** The Wyrdmark's seed screen (from the shire map). */
  wyrd: (): void => scenes().replace(new WyrdScene()),
  records: (): void => scenes().replace(new RecordsScene()),
  /** A fresh run. `data.startT` is the "jump to moment" hook. */
  launch: (data: GameSceneData = {}): void => scenes().replace(new GameScene(), data),
  /** Overlays push over the current scene, which keeps rendering underneath, frozen. */
  pause: (game: GameScene): void => scenes().push(new PauseOverlay(), game),
  settings: (): void => scenes().push(new SettingsOverlay()),
  results: (data: ResultsData): void => scenes().push(new ResultsOverlay(), data),
  closeOverlay: (): void => scenes().pop(),
};

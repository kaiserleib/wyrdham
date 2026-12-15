import type { GameModule } from '../../game/module';
import { fxLayers, fxSystem, initFx } from './fxSystem';

export {
  FX_OVERLAY_Z,
  FX_Z,
  Fx,
  HIT_SFX_GAP,
  PARTICLE_BUDGET,
  POPUP_DMG,
  SMASH_SFX_GAP,
  buildingFlash,
  buildingLift,
  fxFor,
  hapticsAreEnabled,
  setHapticsEnabled,
  type FxOptions,
} from './fxSystem';
export { HITSTOP_MAX, HitstopGate, requestHitstop, setHitstopSink } from './hitstop';
export {
  PARTICLE_CAPACITY,
  PK,
  ParticlePool,
  RAMP,
  SPARK_SOFT_CAP,
  type ParticleKind,
  type RampId,
} from './particles';
export { BANNER_TIME, Banner } from './banner';
export { MusicCues, isFrayKind, musicFor, type SongCue } from './music';
export { Popups } from './popups';
export { SHAKE_MAX, Shake } from './shake';
export { ARROW_TIME, Shots } from './shots';
export { TOAST_TIME, Toasts } from './toasts';
export { PETAL_CAPACITY, SNOW_CAPACITY, SNOW_STEADY, Weather } from './weather';

/**
 * Presentation only: listens to events, never writes world state, and is not in
 * SIM_MODULES, so headless runs behave identically without it.
 */
export const fxModule: GameModule = {
  name: 'fx',
  init: initFx,
  systems: [fxSystem],
  layers: fxLayers,
};

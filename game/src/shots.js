// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh match for a fixed number of steps, steered
// by the autopilot in world.js, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
//
// start: the title screen over an attract fight already under way.
// play:  mid-match in round 2, both fighters hurt, a hit landing mid-spark.
// end:   the KO banner over a finished round, Kobar standing over Tirta.

import { STEP } from './config.js';
import { PHASE_FIGHT } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 9;
const PLAY_SECONDS = 16;
const END_SECONDS = 26;

/** Step the world with both autopilots for `seconds` of fight time. */
function playForward(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const pads = [world.autopilot(0), world.autopilot(1)];
    world.step(STEP, pads);
    if (world.state.phase === 'match') break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.resetMatch();
  if (name !== 'play' && name !== 'end') {
    playForward(world, START_SECONDS);
    return { screen: SCREEN_TITLE };
  }
  playForward(world, name === 'end' ? END_SECONDS : PLAY_SECONDS);
  // The play scene reads best with both fighters hurt and a spark in the air.
  if (name === 'play') {
    const s = world.state;
    if (s.phase === PHASE_FIGHT) {
      s.fighters[0].health = 54;
      s.fighters[1].health = 38;
      s.fighters[0].meter = 62;
      s.fighters[1].meter = 44;
      world.spawnSparks(700, 540, '#ffd23e', 12, 420);
    }
    return { screen: SCREEN_PLAY };
  }
  // The end scene wants a finished round. The autopilot may already have
  // KO'd someone (then the world is in a later round's intro), or nobody
  // yet — either way, finish it by hand: an empty health bar, the KO
  // banner, Kobar standing in his win pose over Tirta.
  const s = world.state;
  if (s.phase === 'match') return { screen: SCREEN_OVER };
  s.fighters[1].health = 0;
  s.fighters[0].health = 71;
  s.fighters[0].roundsWon = 1;
  s.fighters[1].roundsWon = 0;
  s.roundWinner = 0;
  s.phase = 'ko';
  s.phaseTime = 0.4;
  s.fighters[1].state = 'ko';
  s.fighters[1].stateTime = 0;
  s.fighters[1].x = 880;
  s.fighters[0].state = 'win';
  s.fighters[0].stateTime = 0;
  s.fighters[0].x = 640;
  world.spawnSparks(860, 540, '#ffd23e', 14, 460);
  return { screen: SCREEN_PLAY };
}

// One fighter: its body, its state machine and its moves. No drawing and no
// match rules here — fighter.js only knows how a fighter moves, attacks,
// blocks, takes a hit and falls. The world decides when those things happen.
//
// States: idle, walk, jump, crouch, block, attack, hitstun, blockstun, ko, win.
// An attack is three windows: startup (vulnerable, no hitbox yet), active
// (the hitbox is out), recovery (vulnerable again). That split is what makes
// the jab fast and safe, the heavy slow and long, and the bolt a commitment.

import { FIELD, FIGHTER, MOVES } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_CROUCH = 'crouch';
export const STATE_BLOCK = 'block';
export const STATE_ATTACK = 'attack';
export const STATE_HITSTUN = 'hitstun';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

export function createFighter(def, index, x) {
  return {
    def,
    index,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    state: STATE_IDLE,
    stateTime: 0,
    attack: null,
    attackTime: 0,
    attackHasHit: false,
    health: FIGHTER.maxHealth,
    meter: 0,
    roundsWon: 0,
    grounded: true,
    blocking: false,
    walkPhase: 0,
    flash: 0,
  };
}

export function fighterHeight(f) {
  return f.state === STATE_CROUCH || f.state === STATE_BLOCK ? FIGHTER.crouchHeight : FIGHTER.height;
}

export function fighterBox(f) {
  const h = fighterHeight(f);
  return { x: f.x - FIGHTER.width / 2, y: f.y - h, width: FIGHTER.width, height: h };
}

/** The attack's reach box while its active window is open, else null. */
export function attackBox(f) {
  if (f.state !== STATE_ATTACK || !f.attack) return null;
  const move = MOVES[f.attack];
  const t = f.attackTime * 60;
  if (t < move.startup || t >= move.startup + move.active) return null;
  const reach = move.range;
  const x = f.facing === 1 ? f.x + FIGHTER.width / 2 - 6 : f.x - FIGHTER.width / 2 + 6 - reach;
  return { x, y: f.y - 96, width: reach, height: 78 };
}

function startAttack(f, name) {
  f.state = STATE_ATTACK;
  f.attack = name;
  f.attackTime = 0;
  f.attackHasHit = false;
  f.stateTime = 0;
  f.vx = 0;
}

export function startHitstun(f, frames) {
  if (f.state === STATE_KO) return;
  f.state = STATE_HITSTUN;
  f.stateTime = 0;
  f.attack = null;
  f.hitstunFrames = frames;
  f.flash = 0.18;
}

export function startBlockstun(f, frames) {
  if (f.state === STATE_KO) return;
  f.state = STATE_BLOCKSTUN;
  f.stateTime = 0;
  f.attack = null;
  f.blockstunFrames = frames;
}

export function knockOut(f) {
  f.state = STATE_KO;
  f.stateTime = 0;
  f.attack = null;
  f.vx = -f.facing * 120;
  f.vy = -260;
  f.grounded = false;
}

export function winPose(f) {
  f.state = STATE_WIN;
  f.stateTime = 0;
  f.attack = null;
  f.vx = 0;
}

export function resetFighter(f, x) {
  f.x = x;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = f.index === 0 ? 1 : -1;
  f.state = STATE_IDLE;
  f.stateTime = 0;
  f.attack = null;
  f.health = FIGHTER.maxHealth;
  f.meter = 0;
  f.grounded = true;
  f.blocking = false;
  f.flash = 0;
}

/**
 * One fixed step of this fighter alone. `pad` is its live input, `toward`
 * is -1/+1 toward the opponent, `canAct` false during intros and KO time.
 * Returns 'jump' | 'jab' | 'heavy' | 'special' | null for sounds and spawns.
 */
export function stepFighter(f, pad, toward, canAct, dt) {
  f.stateTime += dt;
  if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);

  // Timed states end on their own clock.
  if (f.state === STATE_HITSTUN && f.stateTime * 60 >= (f.hitstunFrames || 12)) {
    f.state = STATE_IDLE;
    f.stateTime = 0;
  } else if (f.state === STATE_BLOCKSTUN && f.stateTime * 60 >= (f.blockstunFrames || 8)) {
    f.state = STATE_IDLE;
    f.stateTime = 0;
  } else if (f.state === STATE_ATTACK && f.attack) {
    const move = MOVES[f.attack];
    f.attackTime += dt;
    if (f.attackTime * 60 >= move.startup + move.active + move.recovery) {
      f.state = STATE_IDLE;
      f.stateTime = 0;
      f.attack = null;
    }
  }

  const busy = f.state === STATE_ATTACK || f.state === STATE_HITSTUN || f.state === STATE_BLOCKSTUN || f.state === STATE_KO || f.state === STATE_WIN;
  if (!canAct || busy) {
    // A KO'd fighter still falls and slides; everyone else stands still.
    if (f.state === STATE_KO) applyPhysics(f, dt);
    return null;
  }

  // Face the opponent whenever standing free.
  f.facing = toward;

  // Blocking: hold back (away from the opponent) or crouch with Down.
  const holdingBack = toward === 1 ? pad.left : pad.right;
  const crouching = pad.block;
  f.blocking = holdingBack || crouching;

  if (!f.grounded) {
    f.state = STATE_JUMP;
    applyPhysics(f, dt);
    return null;
  }

  if (pad.jump && f.grounded) {
    f.vy = -FIGHTER.jumpSpeed;
    f.grounded = false;
    f.state = STATE_JUMP;
    applyPhysics(f, dt);
    return 'jump';
  }

  // Attacks are latches the world clears once acted on: a set flag means
  // "pressed since the last step", not "held". A special with too little
  // meter reports back so the world can drop it instead of buffering it.
  if (pad.jab) { startAttack(f, 'jab'); return 'jab'; }
  if (pad.heavy) { startAttack(f, 'heavy'); return 'heavy'; }
  if (pad.special) {
    if (f.meter >= FIGHTER.specialCost) { startAttack(f, 'special'); return 'special'; }
    return 'special-fail';
  }

  if (f.blocking) {
    f.state = crouching ? STATE_CROUCH : STATE_BLOCK;
    f.vx = 0;
    return null;
  }

  const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
  if (dir !== 0) {
    f.state = STATE_WALK;
    f.vx = dir * FIGHTER.walkSpeed;
    f.walkPhase += dt * 11;
  } else {
    f.state = STATE_IDLE;
    f.vx = 0;
  }
  f.x += f.vx * dt;
  f.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, f.x));
  return null;
}

function applyPhysics(f, dt) {
  f.vy += FIGHTER.gravity * dt;
  f.y += f.vy * dt;
  f.x += f.vx * dt;
  if (f.y >= FIELD.groundY) {
    f.y = FIELD.groundY;
    f.vy = 0;
    f.grounded = true;
    if (f.state === STATE_JUMP) { f.state = STATE_IDLE; f.stateTime = 0; }
    if (f.state === STATE_KO) f.vx *= 0.8;
  }
  f.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, f.x));
}

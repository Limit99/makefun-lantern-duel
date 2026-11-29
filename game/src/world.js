// The match rules and state, with no drawing and no browser in it: the two
// fighters, rounds and timer, projectiles, hit resolution, hitstop, sparks
// and floating damage numbers. step() advances one fixed step and returns
// what happened as bit flags, so the caller can play sounds without the
// world knowing about audio. Nothing here allocates after createWorld returns
// except short-lived particle entries, which are pooled below.

import { FIELD, FIGHTER, INTRO_SECONDS, KO_SECONDS, MOVES, PROJECTILE, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { attackBox, createFighter, fighterBox, knockOut, resetFighter, startBlockstun, startHitstun, stepFighter, winPose, STATE_KO } from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_BELL = 8;
export const EVENT_BOLT = 16;
export const EVENT_JUMP = 32;
export const EVENT_SWING = 64;
export const EVENT_ROUND = 128;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_MATCH = 'match';

const PARTICLE_POOL = 160;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random, defs) {
  const fighters = [createFighter(defs[0], 0, 420), createFighter(defs[1], 1, 860)];
  const projectiles = [];
  for (let i = 0; i < 6; i += 1) projectiles.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, life: 0 });
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff', gravity: 0 });
  const floaters = [];
  for (let i = 0; i < 12; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#fff' });

  const state = {
    fighters,
    projectiles,
    particles,
    floaters,
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timeLeft: ROUND_TIME,
    hitstop: 0,
    shake: 0,
    roundWinner: -1,
    matchWinner: -1,
    emberTimer: 0,
  };

  // Per-fighter autopilot memory for the title screen and the screenshots.
  const ai = [{ cool: 0, blockUntil: 0, plan: 0 }, { cool: 0, blockUntil: 0, plan: 0 }];

  function freeParticle() {
    for (const p of particles) if (!p.active) return p;
    return null;
  }

  function spawnSparks(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (!p) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x; p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v - 60;
      p.life = p.max = 0.28 + random() * 0.22;
      p.size = 2 + random() * 4;
      p.color = color;
      p.gravity = 500;
    }
  }

  function freeFloater() {
    for (const f of floaters) if (!f.active) return f;
    return null;
  }

  function spawnFloater(x, y, text, color) {
    const f = freeFloater();
    if (!f) return;
    f.active = true;
    f.x = x; f.y = y;
    f.text = text;
    f.life = 0.8;
    f.color = color;
  }

  function freeProjectile() {
    for (const p of projectiles) if (!p.active) return p;
    return null;
  }

  function spawnBolt(f) {
    const p = freeProjectile();
    if (!p) return;
    p.active = true;
    p.owner = f.index;
    p.x = f.x + f.facing * 52;
    p.y = f.y - 78;
    p.vx = f.facing * MOVES.special.projectileSpeed;
    p.life = PROJECTILE.life;
  }

  function applyHit(attacker, defender, move, hitX, hitY) {
    const blocked = defender.blocking && defender.facing === -attacker.facing && defender.grounded !== false && defender.state !== STATE_KO;
    const chip = blocked ? move.chip : 0;
    if (blocked) {
      defender.health = Math.max(0, defender.health - chip);
      defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + 4);
      startBlockstun(defender, move.blockstun);
      spawnSparks(hitX, hitY, '#9fd8ff', 6, 260);
      spawnFloater(hitX, hitY - 24, 'BLOCK', '#9fd8ff');
      return EVENT_BLOCK;
    }
    defender.health = Math.max(0, defender.health - move.damage);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + move.meterGain);
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + move.meterGain / 2);
    defender.x += attacker.facing * move.pushback * 0.12;
    defender.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, defender.x));
    startHitstun(defender, move.hitstun);
    state.hitstop = Math.max(state.hitstop, move.hitstop / 60);
    state.shake = Math.max(state.shake, move.damage >= 13 ? 7 : 3);
    spawnSparks(hitX, hitY, attacker.def.accent, 12, 420);
    spawnSparks(hitX, hitY, '#ffffff', 4, 300);
    spawnFloater(hitX, hitY - 30, `-${move.damage}`, '#ffe9a8');
    if (defender.health <= 0) return EVENT_HIT | EVENT_KO;
    return EVENT_HIT;
  }

  function resolveMelee(attacker, defender) {
    if (attacker.attackHasHit) return 0;
    const box = attackBox(attacker);
    if (!box) return 0;
    if (!overlaps(box, fighterBox(defender))) return 0;
    attacker.attackHasHit = true;
    const hitX = defender.x - attacker.facing * 20;
    const hitY = defender.y - 70;
    return applyHit(attacker, defender, MOVES[attacker.attack], hitX, hitY);
  }

  function resolveProjectiles() {
    let events = 0;
    for (const p of projectiles) {
      if (!p.active) continue;
      p.life -= STEP;
      p.x += p.vx * STEP;
      if (p.life <= 0 || p.x < FIELD.leftWall - 40 || p.x > FIELD.rightWall + 40) { p.active = false; continue; }
      const target = fighters[1 - p.owner];
      const box = { x: p.x - PROJECTILE.width / 2, y: p.y - PROJECTILE.height / 2, width: PROJECTILE.width, height: PROJECTILE.height };
      if (overlaps(box, fighterBox(target))) {
        p.active = false;
        events |= applyHit(fighters[p.owner], target, MOVES.special, p.x, p.y);
        continue;
      }
      for (const other of projectiles) {
        if (!other.active || other === p || other.owner === p.owner) continue;
        const obox = { x: other.x - PROJECTILE.width / 2, y: other.y - PROJECTILE.height / 2, width: PROJECTILE.width, height: PROJECTILE.height };
        if (overlaps(box, obox)) {
          p.active = false;
          other.active = false;
          spawnSparks(p.x, p.y, '#ffffff', 10, 360);
          break;
        }
      }
    }
    return events;
  }

  function separateBodies() {
    const [a, b] = fighters;
    const overlap = (FIGHTER.width - 8) - Math.abs(a.x - b.x);
    if (overlap <= 0 || !a.grounded || !b.grounded) return;
    if (a.state === STATE_KO || b.state === STATE_KO) return;
    const push = overlap / 2;
    if (a.x < b.x) { a.x -= push; b.x += push; } else { a.x += push; b.x -= push; }
    a.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, a.x));
    b.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, b.x));
  }

  function stepParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) { f.active = false; continue; }
      f.y -= 42 * dt;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
  }

  function startRound() {
    resetFighter(fighters[0], 420);
    resetFighter(fighters[1], 860);
    for (const p of projectiles) p.active = false;
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
    state.timeLeft = ROUND_TIME;
    state.hitstop = 0;
    state.shake = 0;
    state.roundWinner = -1;
  }

  function resetMatch() {
    fighters[0].roundsWon = 0;
    fighters[1].roundsWon = 0;
    state.round = 1;
    state.matchWinner = -1;
    startRound();
  }

  function endRound(winner) {
    state.roundWinner = winner;
    if (winner >= 0) fighters[winner].roundsWon += 1;
    state.phase = PHASE_KO;
    state.phaseTime = 0;
    if (winner >= 0) {
      knockOut(fighters[1 - winner]);
      winPose(fighters[winner]);
    }
    return EVENT_KO;
  }

  // The pad's jump and attack flags are latches the input sets on keydown
  // and this step clears once the fighter has acted on them, so a held key
  // never re-fires and a short press is never lost between frames.
  function edgePad(pad) {
    return {
      left: pad.left, right: pad.right, jump: pad.jump, block: pad.block,
      jab: pad.jab, heavy: pad.heavy, special: pad.special,
    };
  }

  function clearLatch(pad, act) {
    if (act === 'jump') pad.jump = false;
    else if (act === 'jab') pad.jab = false;
    else if (act === 'heavy') pad.heavy = false;
    else if (act === 'special' || act === 'special-fail') pad.special = false;
  }

  /**
   * One fixed step. `pads` are the two live input pads (or autopilot pads).
   * During the intro and KO phases fighters cannot act; during hitstop the
   * fighters freeze while sparks keep flying.
   */
  function step(dt, pads) {
    let events = 0;
    state.phaseTime += dt;
    stepParticles(dt);

    // Ambient lantern embers drifting up over the bridge, always.
    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      state.emberTimer = 0.4 + random() * 0.5;
      const p = freeParticle();
      if (p) {
        p.active = true;
        p.x = 80 + random() * 1120;
        p.y = FIELD.groundY + 6;
        p.vx = (random() - 0.5) * 20;
        p.vy = -26 - random() * 30;
        p.life = p.max = 2.2;
        p.size = 2 + random() * 2;
        p.color = random() < 0.5 ? '#ffca6a' : '#ff9a3d';
        p.gravity = -14;
      }
    }

    if (state.phase === PHASE_INTRO) {
      if (state.phaseTime >= INTRO_SECONDS) {
        state.phase = PHASE_FIGHT;
        state.phaseTime = 0;
        events |= EVENT_BELL;
      }
      return events;
    }
    if (state.phase === PHASE_KO) {
      // The KO'd fighter still falls and slides while the banner holds.
      const idle = { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };
      stepFighter(fighters[0], idle, 1, false, dt);
      stepFighter(fighters[1], idle, -1, false, dt);
      if (state.phaseTime >= KO_SECONDS) {
        if (fighters[0].roundsWon >= ROUNDS_TO_WIN || fighters[1].roundsWon >= ROUNDS_TO_WIN) {
          state.matchWinner = fighters[0].roundsWon >= ROUNDS_TO_WIN ? 0 : 1;
          state.phase = PHASE_MATCH;
          state.phaseTime = 0;
          events |= EVENT_ROUND;
        } else {
          state.round += 1;
          startRound();
          events |= EVENT_ROUND;
        }
      }
      return events;
    }
    if (state.phase === PHASE_MATCH) return events;

    // PHASE_FIGHT
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - dt);
      return events;
    }

    const [a, b] = fighters;
    const towardA = a.x < b.x ? 1 : -1;
    const towardB = -towardA;
    const edgeA = edgePad(pads[0]);
    const edgeB = edgePad(pads[1]);
    const actA = stepFighter(a, edgeA, towardA, true, dt);
    const actB = stepFighter(b, edgeB, towardB, true, dt);
    clearLatch(pads[0], actA);
    clearLatch(pads[1], actB);
    for (const act of [actA, actB]) {
      if (act === 'jump') events |= EVENT_JUMP;
      else if (act === 'jab' || act === 'heavy') events |= EVENT_SWING;
    }

    // A special fires its bolt the moment its startup ends.
    for (const f of fighters) {
      if (f.state === 'attack' && f.attack === 'special' && !f.boltSpawned && f.attackTime * 60 >= MOVES.special.startup) {
        f.boltSpawned = true;
        if (f.meter >= FIGHTER.specialCost) {
          f.meter -= FIGHTER.specialCost;
          spawnBolt(f);
          events |= EVENT_BOLT;
        }
      }
    }

    separateBodies();
    events |= resolveMelee(a, b);
    events |= resolveMelee(b, a);
    events |= resolveProjectiles();

    if (events & EVENT_KO) {
      const winner = a.health <= 0 ? 1 : 0;
      events |= endRound(winner);
      return events;
    }
    if (state.timeLeft <= 0) {
      if (a.health === b.health) {
        state.roundWinner = -1;
        state.phase = PHASE_KO;
        state.phaseTime = 0;
        return events | EVENT_KO;
      }
      const winner = a.health > b.health ? 0 : 1;
      events |= endRound(winner);
    }
    return events;
  }

  /**
   * A simple autopilot pad for one fighter: walk into range, strike with the
   * jab up close or the heavy at its edge, throw a bolt from afar when the
   * meter is full, and sometimes hold block when the opponent winds up.
   * It plays the title screen's attract fight and stages the screenshots.
   */
  function autopilot(index) {
    const me = fighters[index];
    const foe = fighters[1 - index];
    const mem = ai[index];
    const toward = me.x < foe.x ? 1 : -1;
    const dist = Math.abs(me.x - foe.x);
    const pad = { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };
    mem.cool -= STEP;
    if (me.state === 'hitstun' || me.state === 'blockstun' || me.state === 'attack' || me.state === STATE_KO) return pad;
    if (state.phaseTime < mem.blockUntil) { pad.block = true; return pad; }
    if (foe.state === 'attack' && foe.attack === 'heavy' && dist < 170 && random() < 0.5) {
      mem.blockUntil = state.phaseTime + 0.35;
      pad.block = true;
      return pad;
    }
    if (dist > 240) {
      if (me.meter >= FIGHTER.specialCost && mem.cool <= 0) { pad.special = true; mem.cool = 1.2; return pad; }
      if (toward === 1) pad.right = true; else pad.left = true;
      if (random() < 0.004) pad.jump = true;
    } else if (dist > 120) {
      if (toward === 1) pad.right = true; else pad.left = true;
      if (mem.cool <= 0 && random() < 0.08) { pad.heavy = true; mem.cool = 0.9; }
    } else if (mem.cool <= 0) {
      if (random() < 0.55) pad.jab = true;
      else pad.heavy = true;
      mem.cool = 0.55 + random() * 0.5;
    }
    return pad;
  }

  resetMatch();
  return { state, step, startRound, resetMatch, autopilot, spawnSparks };
}

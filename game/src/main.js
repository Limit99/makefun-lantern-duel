// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and match over. On the title screen the two fighters fight
// each other by autopilot behind the panel — an attract mode, and the same
// autopilot stages the screenshots.
//
// ?seed=N fixes the match. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, FIGHTERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BELL, EVENT_BLOCK, EVENT_BOLT, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_SWING, PHASE_FIGHT, PHASE_MATCH } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_REMATCH, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), FIGHTERS);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readRecord() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveRecord(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function recordLine() {
  const record = readRecord();
  return record === '' ? 'No duels recorded yet in this browser.' : `Last duel: ${record}`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  let done = false;
  function paint() {
    if (done) return;
    renderer.draw(world.state, scene.screen, recordLine());
    painted += 1;
    if (painted >= 2) {
      done = true;
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
  requestAnimationFrame(paint);
  // Fallback for a browser that throttles animation frames on a still page:
  // paint on timers too, so the scene is always fully drawn and flagged.
  setTimeout(paint, 300);
  setTimeout(paint, 900);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_HIT) audio.jab();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_BOLT) audio.bolt();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_SWING) audio.heavy();
    if (events & EVENT_BELL) audio.bell();
    if (events & EVENT_KO) audio.ko();
  }

  function startMatch() {
    world.resetMatch();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Round 1. Kobar versus Tirta. Fight!');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const w = world.state.fighters[world.state.matchWinner];
    if (w) saveRecord(`${w.def.name} won ${w.roundsWon}–${world.state.fighters[1 - world.state.matchWinner].roundsWon}`);
    announce(w ? `${w.def.name} wins the duel.` : 'The duel is a draw.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (input.takeMute()) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_REMATCH && (screen === SCREEN_OVER || screen === SCREEN_PLAY)) startMatch();
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const pads = screen === SCREEN_TITLE
      ? [world.autopilot(0), world.autopilot(1)]
      : input.pads;
    const events = world.step(STEP, pads);
    playEvents(events);
    if (world.state.phase === PHASE_MATCH && screen === SCREEN_PLAY) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, recordLine());
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Duel. Two players, one keyboard. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

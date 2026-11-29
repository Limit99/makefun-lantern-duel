// Keyboard input for two fighters sharing one keyboard, plus the one-shot
// presses (start, pause, rematch) queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.
//
// P1 (left side): A/D walk, W jump, S block, F jab, G heavy slash, H bolt.
// P2 (right side): arrows walk/jump/block, comma jab, period heavy, slash bolt.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_REMATCH = 4;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_JAB = new Set(['KeyF']);
const P1_HEAVY = new Set(['KeyG']);
const P1_SPECIAL = new Set(['KeyH']);

const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_JAB = new Set(['Comma']);
const P2_HEAVY = new Set(['Period']);
const P2_SPECIAL = new Set(['Slash']);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const REMATCH = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);

function emptyPad() {
  return { left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false };
}

export function createInput(target) {
  const p1 = emptyPad();
  const p2 = emptyPad();
  let actions = 0;
  let mutePressed = false;

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (CONFIRM.has(code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (REMATCH.has(code)) {
      if (!event.repeat) actions |= ACTION_REMATCH;
    } else if (MUTE.has(code)) {
      if (!event.repeat) mutePressed = true;
    } else if (P1_LEFT.has(code)) p1.left = true;
    else if (P1_RIGHT.has(code)) p1.right = true;
    else if (P1_JUMP.has(code)) p1.jump = true;
    else if (P1_BLOCK.has(code)) p1.block = true;
    else if (P1_JAB.has(code)) p1.jab = true;
    else if (P1_HEAVY.has(code)) p1.heavy = true;
    else if (P1_SPECIAL.has(code)) p1.special = true;
    else if (P2_LEFT.has(code)) p2.left = true;
    else if (P2_RIGHT.has(code)) p2.right = true;
    else if (P2_JUMP.has(code)) p2.jump = true;
    else if (P2_BLOCK.has(code)) p2.block = true;
    else if (P2_JAB.has(code)) p2.jab = true;
    else if (P2_HEAVY.has(code)) p2.heavy = true;
    else if (P2_SPECIAL.has(code)) p2.special = true;
    else return;
    event.preventDefault();
  });

  // Movement and block are levels: they end on keyup. Jump and attacks are
  // latches: keyup leaves them set, and the world clears each one once the
  // fighter has acted on it. A short press is then never lost between two
  // frames, and a press during hitstun buffers until the fighter is free.
  window.addEventListener('keyup', (event) => {
    const code = event.code;
    if (P1_LEFT.has(code)) p1.left = false;
    else if (P1_RIGHT.has(code)) p1.right = false;
    else if (P1_BLOCK.has(code)) p1.block = false;
    else if (P2_LEFT.has(code)) p2.left = false;
    else if (P2_RIGHT.has(code)) p2.right = false;
    else if (P2_BLOCK.has(code)) p2.block = false;
  });

  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    for (const pad of [p1, p2]) for (const key of Object.keys(pad)) pad[key] = false;
  });

  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The two pads, read live each frame; attacks are edge-triggered by the world. */
    pads: [p1, p2],
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True once when M was pressed since the last call. */
    takeMute() {
      const taken = mutePressed;
      mutePressed = false;
      return taken;
    },
  };
}

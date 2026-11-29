// Lantern Duel: every tuning number, colour and move in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 618, leftWall: 36, rightWall: 1244 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the healthier fighter takes a round that times out. */
export const ROUND_TIME = 60;
/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;
/** Seconds the ROUND / FIGHT banner holds before fighters may move. */
export const INTRO_SECONDS = 1.6;
/** Seconds the KO banner holds before the next round or the match panel. */
export const KO_SECONDS = 2.4;

export const FIGHTER = {
  width: 62,
  height: 112,
  crouchHeight: 72,
  walkSpeed: 265,
  jumpSpeed: 830,
  gravity: 2350,
  maxHealth: 100,
  maxMeter: 100,
  specialCost: 30,
};

export const MOVES = {
  jab: {
    name: 'Jab',
    startup: 4, active: 4, recovery: 8,
    range: 82, damage: 6, hitstun: 13, blockstun: 8,
    pushback: 70, meterGain: 7, hitstop: 4, chip: 1,
  },
  heavy: {
    name: 'Heavy Slash',
    startup: 12, active: 5, recovery: 18,
    range: 108, damage: 13, hitstun: 21, blockstun: 12,
    pushback: 190, meterGain: 11, hitstop: 7, chip: 2,
  },
  special: {
    name: 'Lantern Bolt',
    startup: 14, active: 2, recovery: 20,
    range: 0, damage: 10, hitstun: 16, blockstun: 10,
    pushback: 120, meterGain: 0, hitstop: 5, chip: 2,
    projectileSpeed: 540,
  },
};

export const PROJECTILE = { width: 26, height: 26, life: 2.2 };

export const FIGHTERS = [
  {
    id: 'kobar',
    name: 'KOBAR',
    title: 'Ember Fox Spirit',
    body: '#e8642a',
    dark: '#a83c14',
    light: '#ffb347',
    accent: '#ffd23e',
    bolt: '#ff9a3d',
    boltCore: '#fff3c4',
  },
  {
    id: 'tirta',
    name: 'TIRTA',
    title: 'Tide Heron Spirit',
    body: '#1f9e8e',
    dark: '#0f5f63',
    light: '#7fe3d0',
    accent: '#bfefff',
    bolt: '#4fd8e8',
    boltCore: '#eafcff',
  },
];

export const PALETTE = {
  backdrop: '#160f24',
  skyTop: '#2b1745',
  skyMid: '#6b2d55',
  skyLow: '#e2703a',
  sun: '#ffd98a',
  water: '#241a3d',
  waterLine: '#e2703a',
  bridge: '#4a2c1e',
  bridgeTop: '#6b4226',
  rope: '#c9a25e',
  lanternGlow: '#ffca6a',
  panel: '#1d1428',
  panelEdge: '#ffca6a',
  text: '#fff6e6',
  muted: '#d8b48a',
  timer: '#241a3d',
  barBack: '#2a1e33',
  barP1: '#ff7a2f',
  barP2: '#2fd4c4',
  meter: '#ffd23e',
  spark: '#ffe9a8',
  ko: '#ff5340',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-duel.record';

// Drawing only: the match state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Every fighter is drawn from flat vector
// shapes — no image files — so the two spirits read as distinct silhouettes
// even shrunk to a contact sheet: Kobar the ember fox (round, orange, eared,
// flame tail) against Tirta the tide heron (tall, teal, long beak, crest).

import { FIELD, FIGHTERS, FONT, PALETTE } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_KO, PHASE_MATCH } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 660, line: 32 };
const LANTERNS = [
  { x: 120, y: 96, r: 26, sway: 0.7 }, { x: 300, y: 70, r: 20, sway: 1.1 },
  { x: 520, y: 88, r: 24, sway: 0.9 }, { x: 760, y: 72, r: 20, sway: 1.3 },
  { x: 980, y: 92, r: 26, sway: 0.8 }, { x: 1160, y: 76, r: 20, sway: 1.0 },
];
const CLOUDS = [
  { x: 150, y: 120, w: 190, s: 0.10 }, { x: 620, y: 84, w: 240, s: 0.07 },
  { x: 1020, y: 140, w: 170, s: 0.12 },
];

function lerp(a, b, t) { return a + (b - a) * t; }

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let time = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawSky() {
    const g = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low sun over the water.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(640, 470, 62, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 138, 0.25)';
    context.beginPath();
    context.arc(640, 470, 86, 0, Math.PI * 2);
    context.fill();
    // Slow clouds.
    context.fillStyle = 'rgba(255, 190, 150, 0.16)';
    for (const c of CLOUDS) {
      const cx = ((c.x + time * 12 * c.s) % (FIELD.width + 260)) - 130;
      context.beginPath();
      context.ellipse(cx, c.y, c.w / 2, 20, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Distant pagoda roofs, dark against the dusk.
    context.fillStyle = '#241633';
    for (const [px, pw, ph] of [[90, 150, 150], [1030, 170, 180], [1120, 110, 120]]) {
      context.fillRect(px, FIELD.groundY - ph, pw, ph);
      context.beginPath();
      context.moveTo(px - 14, FIELD.groundY - ph);
      context.lineTo(px + pw / 2, FIELD.groundY - ph - 42);
      context.lineTo(px + pw + 14, FIELD.groundY - ph);
      context.closePath();
      context.fill();
    }
  }

  function drawWater() {
    context.fillStyle = PALETTE.water;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.strokeStyle = 'rgba(255, 210, 138, 0.35)';
    context.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const y = FIELD.groundY + 18 + i * 16;
      const off = Math.sin(time * 1.4 + i * 1.7) * 8;
      context.beginPath();
      context.moveTo(60 + off, y);
      context.lineTo(1220 + off, y);
      context.stroke();
    }
    // Sun's reflection.
    context.fillStyle = 'rgba(255, 217, 138, 0.20)';
    context.fillRect(600, FIELD.groundY + 6, 80, 8);
    context.fillRect(612, FIELD.groundY + 26, 56, 6);
  }

  function drawBridge() {
    // The fighters stand on a lantern bridge: planks, posts and ropes.
    context.fillStyle = PALETTE.bridge;
    context.fillRect(0, FIELD.groundY - 14, FIELD.width, 14);
    context.fillStyle = PALETTE.bridgeTop;
    context.fillRect(0, FIELD.groundY - 18, FIELD.width, 6);
    context.strokeStyle = 'rgba(0,0,0,0.35)';
    context.lineWidth = 2;
    for (let x = 40; x < FIELD.width; x += 72) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY - 18);
      context.lineTo(x, FIELD.groundY - 4);
      context.stroke();
    }
    context.strokeStyle = PALETTE.rope;
    context.lineWidth = 3;
    for (const y of [FIELD.groundY - 64, FIELD.groundY - 44]) {
      context.beginPath();
      context.moveTo(0, y);
      for (let x = 0; x <= FIELD.width; x += 80) context.lineTo(x, y + Math.sin(x * 0.02 + time) * 2);
      context.stroke();
    }
    context.fillStyle = PALETTE.bridge;
    for (let x = 60; x < FIELD.width; x += 220) context.fillRect(x, FIELD.groundY - 84, 10, 84);
  }

  function drawLanterns() {
    for (const l of LANTERNS) {
      const sway = Math.sin(time * l.sway) * 5;
      const x = l.x + sway;
      context.strokeStyle = PALETTE.rope;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(l.x, 0);
      context.lineTo(x, l.y - l.r);
      context.stroke();
      const glow = context.createRadialGradient(x, l.y, 4, x, l.y, l.r + 26);
      glow.addColorStop(0, 'rgba(255, 202, 106, 0.55)');
      glow.addColorStop(1, 'rgba(255, 202, 106, 0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(x, l.y, l.r + 26, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ff5a3c';
      context.beginPath();
      context.ellipse(x, l.y, l.r * 0.72, l.r, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd23e';
      context.fillRect(x - l.r * 0.72, l.y - 4, l.r * 1.44, 8);
      context.fillStyle = '#7a2d12';
      context.fillRect(x - 5, l.y - l.r - 5, 10, 6);
      context.fillRect(x - 5, l.y + l.r - 1, 10, 6);
    }
  }

  function drawShadow(f) {
    const h = f.grounded ? 1 : Math.max(0.4, 1 - (FIELD.groundY - f.y) / 420);
    context.fillStyle = `rgba(0, 0, 0, ${0.35 * h})`;
    context.beginPath();
    context.ellipse(f.x, FIELD.groundY + 2, 42 * h, 8 * h, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawLimb(x1, y1, x2, y2, width, color) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function drawFighterKobar(f) {
    const d = f.def;
    const crouch = f.state === 'crouch' || f.state === 'block';
    const bob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 : Math.sin(time * 2 + f.index) * 1.5;
    const lean = f.state === 'hitstun' ? -0.22 : f.state === 'attack' ? 0.14 : 0.05;
    context.save();
    context.translate(f.x, f.y);
    context.scale(f.facing, 1);
    context.rotate(lean);
    if (crouch) context.scale(1.12, 0.72);
    if (f.state === 'ko') { context.rotate(-Math.PI / 2 * 0.9); context.translate(0, 6); }
    const bodyY = -58 + bob;
    // Flame tail, flickering.
    const flick = Math.sin(time * 9 + f.index * 3) * 4;
    context.fillStyle = d.light;
    context.beginPath();
    context.moveTo(-14, bodyY + 18);
    context.quadraticCurveTo(-52 - flick, bodyY - 6, -34, bodyY - 34 - flick);
    context.quadraticCurveTo(-16, bodyY - 26, -10, bodyY - 2);
    context.closePath();
    context.fill();
    // Legs.
    const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;
    drawLimb(-8, bodyY + 34, -12 + step, 0, 9, d.dark);
    drawLimb(8, bodyY + 34, 12 - step, 0, 9, d.dark);
    // Body.
    context.fillStyle = d.body;
    context.beginPath();
    context.ellipse(0, bodyY, 24, 36, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff2dd';
    context.beginPath();
    context.ellipse(6, bodyY + 8, 13, 22, 0, 0, Math.PI * 2);
    context.fill();
    // Arms: reach out during an attack, guard up while blocking.
    const reach = attackReach(f);
    if (f.state === 'block' || f.state === 'blockstun') {
      drawLimb(6, bodyY - 12, 34, bodyY - 30, 8, d.dark);
      drawLimb(6, bodyY + 2, 32, bodyY - 8, 8, d.dark);
    } else if (reach > 0) {
      drawLimb(8, bodyY - 10, 16 + reach, bodyY - 16, 9, d.body);
      context.fillStyle = d.accent;
      context.beginPath();
      context.arc(16 + reach, bodyY - 16, 7, 0, Math.PI * 2);
      context.fill();
    } else {
      drawLimb(8, bodyY - 8, 26, bodyY + 10, 8, d.body);
    }
    if (f.state === 'win') drawLimb(8, bodyY - 10, 30, bodyY - 52, 8, d.body);
    // Head with fox ears and snout.
    context.fillStyle = d.body;
    context.beginPath();
    context.moveTo(-16, bodyY - 26);
    context.lineTo(-20, bodyY - 56);
    context.lineTo(-4, bodyY - 38);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(16, bodyY - 26);
    context.lineTo(20, bodyY - 56);
    context.lineTo(4, bodyY - 38);
    context.closePath();
    context.fill();
    context.beginPath();
    context.arc(0, bodyY - 26, 21, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = d.light;
    context.beginPath();
    context.moveTo(12, bodyY - 22);
    context.lineTo(38, bodyY - 12);
    context.lineTo(12, bodyY - 8);
    context.closePath();
    context.fill();
    context.fillStyle = '#1d1428';
    context.beginPath();
    context.arc(10, bodyY - 32, 3.4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(36, bodyY - 12, 3, 0, Math.PI * 2);
    context.fill();
    if (f.flash > 0) {
      context.globalAlpha = Math.min(0.85, f.flash * 4);
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.ellipse(0, bodyY, 24, 36, 0, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }
    context.restore();
    drawBlockShield(f);
  }

  function drawFighterTirta(f) {
    const d = f.def;
    const crouch = f.state === 'crouch' || f.state === 'block';
    const bob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 : Math.sin(time * 2 + f.index) * 1.5;
    const lean = f.state === 'hitstun' ? -0.22 : f.state === 'attack' ? 0.14 : 0.05;
    context.save();
    context.translate(f.x, f.y);
    context.scale(f.facing, 1);
    context.rotate(lean);
    if (crouch) context.scale(1.12, 0.72);
    if (f.state === 'ko') { context.rotate(-Math.PI / 2 * 0.9); context.translate(0, 6); }
    const bodyY = -58 + bob;
    // Long heron legs.
    const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 : 0;
    drawLimb(-6, bodyY + 30, -10 + step, 0, 6, d.dark);
    drawLimb(6, bodyY + 30, 10 - step, 0, 6, d.dark);
    // Slim body.
    context.fillStyle = d.body;
    context.beginPath();
    context.ellipse(0, bodyY, 18, 38, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = d.light;
    context.beginPath();
    context.ellipse(4, bodyY + 10, 10, 24, 0, 0, Math.PI * 2);
    context.fill();
    // Wing arm: sweeps far on a heavy slash.
    const reach = attackReach(f);
    if (f.state === 'block' || f.state === 'blockstun') {
      drawLimb(4, bodyY - 14, 32, bodyY - 32, 7, d.dark);
      drawLimb(4, bodyY, 30, bodyY - 10, 7, d.dark);
    } else if (reach > 0) {
      drawLimb(6, bodyY - 12, 14 + reach, bodyY - 20, 8, d.body);
      context.fillStyle = d.accent;
      context.beginPath();
      context.moveTo(14 + reach, bodyY - 26);
      context.lineTo(34 + reach, bodyY - 20);
      context.lineTo(14 + reach, bodyY - 12);
      context.closePath();
      context.fill();
    } else {
      drawLimb(6, bodyY - 10, 22, bodyY + 12, 7, d.body);
    }
    if (f.state === 'win') drawLimb(6, bodyY - 12, 28, bodyY - 54, 7, d.body);
    // Long neck, beak head, crest feathers.
    drawLimb(4, bodyY - 30, 12, bodyY - 58, 9, d.body);
    context.fillStyle = d.dark;
    context.beginPath();
    context.moveTo(2, bodyY - 52);
    context.lineTo(-16, bodyY - 66);
    context.lineTo(-12, bodyY - 58);
    context.closePath();
    context.fill();
    context.fillStyle = d.body;
    context.beginPath();
    context.arc(12, bodyY - 60, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = d.accent;
    context.beginPath();
    context.moveTo(24, bodyY - 64);
    context.lineTo(52, bodyY - 56);
    context.lineTo(24, bodyY - 52);
    context.closePath();
    context.fill();
    context.fillStyle = '#1d1428';
    context.beginPath();
    context.arc(16, bodyY - 64, 3.2, 0, Math.PI * 2);
    context.fill();
    if (f.flash > 0) {
      context.globalAlpha = Math.min(0.85, f.flash * 4);
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.ellipse(0, bodyY, 18, 38, 0, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }
    context.restore();
    drawBlockShield(f);
  }

  /** How far the fighter's striking arm is extended right now, in pixels. */
  function attackReach(f) {
    if (f.state !== 'attack' || !f.attack) return 0;
    const t = f.attackTime * 60;
    if (f.attack === 'jab') return t < 4 ? t * 6 : t < 8 ? 24 : Math.max(0, 24 - (t - 8) * 4);
    if (f.attack === 'heavy') return t < 12 ? t * 3.4 : t < 17 ? 42 : Math.max(0, 42 - (t - 17) * 3);
    if (f.attack === 'special') return t < 14 ? t * 2.2 : 30;
    return 0;
  }

  function drawBlockShield(f) {
    if (f.state !== 'block' && f.state !== 'blockstun' && f.state !== 'crouch') return;
    const x = f.x + f.facing * 44;
    const y = f.y - 62;
    context.strokeStyle = 'rgba(159, 216, 255, 0.9)';
    context.lineWidth = 5;
    context.beginPath();
    context.arc(x, y, 34, -Math.PI / 2.4, Math.PI / 2.4);
    context.stroke();
    context.fillStyle = 'rgba(159, 216, 255, 0.16)';
    context.beginPath();
    context.arc(x, y, 34, -Math.PI / 2.4, Math.PI / 2.4);
    context.closePath();
    context.fill();
  }

  function drawFighter(f) {
    drawShadow(f);
    if (f.def.id === 'kobar') drawFighterKobar(f);
    else drawFighterTirta(f);
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      if (!p.active) continue;
      const owner = state.fighters[p.owner];
      const g = context.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26);
      g.addColorStop(0, owner.def.boltCore);
      g.addColorStop(0.5, owner.def.bolt);
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      context.fillStyle = g;
      context.beginPath();
      context.arc(p.x, p.y, 26, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = owner.def.boltCore;
      context.beginPath();
      context.arc(p.x, p.y, 8, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
    for (const f of state.floaters) {
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, f.life / 0.8);
      text(f.text, f.x, f.y, 24, f.color, 'center', 'bold');
    }
    context.globalAlpha = 1;
  }

  function drawHealthBars(state) {
    const [a, b] = state.fighters;
    const barW = 480;
    const barH = 26;
    const y = 22;
    // P1 bar, drains from the right; P2 mirrors it.
    context.fillStyle = PALETTE.barBack;
    roundRect(28, y, barW, barH, 6);
    context.fill();
    roundRect(772, y, barW, barH, 6);
    context.fill();
    const fracA = Math.max(0, a.health / 100);
    const fracB = Math.max(0, b.health / 100);
    context.fillStyle = fracA < 0.3 ? '#ff5340' : PALETTE.barP1;
    roundRect(28 + barW * (1 - fracA), y + 3, barW * fracA - 0, barH - 6, 4);
    context.fill();
    context.fillStyle = fracB < 0.3 ? '#ff5340' : PALETTE.barP2;
    roundRect(772, y + 3, barW * fracB, barH - 6, 4);
    context.fill();
    // Names, meter bars and round pips.
    text(a.def.name, 28, y + barH + 26, 22, PALETTE.text, 'left', 'bold');
    text(b.def.name, 1252, y + barH + 26, 22, PALETTE.text, 'right', 'bold');
    text(a.def.title, 28, y + barH + 48, 15, PALETTE.muted, 'left');
    text(b.def.title, 1252, y + barH + 48, 15, PALETTE.muted, 'right');
    context.fillStyle = PALETTE.barBack;
    roundRect(28, y + barH + 56, barW, 9, 4);
    context.fill();
    roundRect(772, y + barH + 56, barW, 9, 4);
    context.fill();
    context.fillStyle = PALETTE.meter;
    roundRect(28, y + barH + 57, barW * (a.meter / 100), 7, 3);
    context.fill();
    roundRect(772 + barW * (1 - b.meter / 100), y + barH + 57, barW * (b.meter / 100), 7, 3);
    context.fill();
    text('BOLT READY', 28, y + barH + 82, 13, a.meter >= 30 ? PALETTE.meter : PALETTE.muted, 'left', 'bold');
    text('BOLT READY', 1252, y + barH + 82, 13, b.meter >= 30 ? PALETTE.meter : PALETTE.muted, 'right', 'bold');
    // Round pips: a lit lantern per round won.
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < a.roundsWon ? PALETTE.lanternGlow : PALETTE.barBack;
      context.beginPath();
      context.arc(300 + i * 26, y + barH + 66, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = i < b.roundsWon ? PALETTE.lanternGlow : PALETTE.barBack;
      context.beginPath();
      context.arc(954 + i * 26, y + barH + 66, 8, 0, Math.PI * 2);
      context.fill();
    }
    // Timer in the middle.
    context.fillStyle = PALETTE.timer;
    context.beginPath();
    context.arc(640, y + 22, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    const secs = Math.ceil(state.timeLeft);
    text(String(secs), 640, y + 31, 30, secs <= 10 ? '#ff5340' : PALETTE.text, 'center', 'bold');
    text(`ROUND ${state.round}`, 640, y + 66, 15, PALETTE.muted, 'center', 'bold');
  }

  function drawBanner(lines, sub) {
    context.fillStyle = 'rgba(20, 12, 32, 0.45)';
    context.fillRect(0, 250, FIELD.width, 150);
    context.textBaseline = 'alphabetic';
    text(lines, 640, 322, 84, PALETTE.text, 'center', 'bold');
    if (sub) text(sub, 640, 366, 26, PALETTE.lanternGlow, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = 150 + lines.length * PANEL.line + 70;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 12, 32, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, PANEL.width, height, 14);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 132 + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 23, PALETTE.lanternGlow, 'center');
  }

  function drawControlsFooter() {
    text('P1  A D move · W jump · S block · F jab · G heavy · H bolt', 28, FIELD.height - 16, 16, 'rgba(255, 246, 230, 0.75)', 'left');
    text('P2  ← → move · ↑ jump · ↓ block · , jab · . heavy · / bolt', 1252, FIELD.height - 16, 16, 'rgba(255, 246, 230, 0.75)', 'right');
  }

  /** Paint one frame: the stage, the fighters, the HUD, then the screen's panel or banner. */
  function draw(state, screen, record) {
    time += 1 / 60;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky();
    drawLanterns();
    drawWater();
    drawBridge();
    for (const f of state.fighters) drawFighter(f);
    drawProjectiles(state);
    drawParticles(state);
    drawHealthBars(state);

    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(20, 12, 32, 0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      text('LANTERN DUEL', 640, 190, 88, PALETTE.text, 'center', 'bold');
      text('KOBAR the ember fox  vs  TIRTA the tide heron — first to 2 rounds', 640, 236, 24, PALETTE.lanternGlow, 'center');
      text('P1 — A D move · W jump · S block · F jab · G heavy slash · H lantern bolt', 640, 330, 22, PALETTE.text, 'center');
      text('P2 — ← → move · ↑ jump · ↓ block · , jab · . heavy slash · / lantern bolt', 640, 362, 22, PALETTE.text, 'center');
      text('Block by holding back or crouching. Land hits to charge your bolt (30).', 640, 398, 20, PALETTE.muted, 'center');
      text(record, 640, 440, 18, PALETTE.muted, 'center');
      text('PRESS SPACE OR CLICK TO FIGHT', 640, 500, 28, PALETTE.lanternGlow, 'center', 'bold');
      return;
    }
    drawControlsFooter();
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The lanterns will wait for you.'], 'Press P to resume');
      return;
    }
    if (screen === SCREEN_OVER) {
      const winner = state.fighters[state.matchWinner];
      drawPanel(
        `${winner ? winner.def.name : 'DRAW'} WINS THE DUEL`,
        [
          `${FIGHTERS[0].name} ${state.fighters[0].roundsWon} — ${state.fighters[1].roundsWon} ${FIGHTERS[1].name}`,
          'Best of 3 rounds · first to 2 takes the lanterns home.',
          record,
        ],
        'Press Enter or R for a rematch',
      );
      return;
    }
    // In-play banners, driven by the match phase.
    if (state.phase === PHASE_INTRO) {
      drawBanner(`ROUND ${state.round}`, state.phaseTime < 0.9 ? 'Get ready…' : 'FIGHT!');
    } else if (state.phase === PHASE_KO) {
      if (state.roundWinner >= 0) {
        const w = state.fighters[state.roundWinner];
        drawBanner('K.O.!', `${w.def.name} takes round ${state.round}`);
      } else {
        drawBanner('DRAW', 'No one takes this round — fight it again');
      }
    } else if (state.phase === PHASE_MATCH) {
      const w = state.fighters[state.matchWinner];
      drawBanner(`${w ? w.def.name : 'DRAW'} WINS!`, 'Press Enter for a rematch');
    }
    if (state.phase === PHASE_FIGHT && state.timeLeft <= 10) {
      text('TIME IS SHORT — FINISH IT', 640, 150, 20, '#ff5340', 'center', 'bold');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

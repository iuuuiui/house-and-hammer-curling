// House & Hammer — match flow: aim, charge, deliver, sweep, score the end.
// You throw red against the rival skip over 4 ends, 8 stones each; the team
// that loses an end takes the hammer (last stone) in the next.
import { SHEET, MATCH, TEAMS, DIFFICULTY, mulberry32, clamp } from './config.js';
import { makeStone, stepStones, anyMoving, applyHogRule, scoreEnd, previewPath, speedOf } from './physics.js';
import { chooseShot, SHOT_NAMES } from './ai.js';
import { ensureAudio, toggleMute, setRumble, clack, swish, chime } from './audio.js';
import { VIEW, drawSheet, drawStone, drawBrushTrail, drawBroom, drawScoreboard, drawHouseInset, drawWeightMeter, drawBanner, worldToScreen, screenToWorld } from './render.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const rng = mulberry32(Number(params.get('seed')) || (Date.now() % 2147483647));

const S = {
  mode: 'title',           // title | aim | charge | slide | aiWait | endSummary | matchOver
  stones: [], end: 1, ends: MATCH.ends, stonesPerEnd: MATCH.stonesPerEnd,
  score: { red: 0, gold: 0 }, endScores: [],
  hammer: 'gold', turn: 'red', thrown: { red: 0, gold: 0 },
  aimAngle: 0.012, spin: 1, charge: 0, chargeDir: 1,
  delivered: null, touched: false, sweep: 0, brushTrail: [], particles: [],
  message: '', messageUntil: 0, difficulty: 2, muted: false,
  aiTimer: 0, summaryTimer: 0, time: 0, lastShot: '', counting: [],
};

function say(text, seconds = 2.6) { S.message = text; S.messageUntil = S.time + seconds; }
function stonesLeft(team) { return S.stonesPerEnd - S.thrown[team]; }
function nextThrower() {
  // Hammer team throws last, so the other team leads off each end.
  const first = S.hammer === 'red' ? 'gold' : 'red';
  const total = S.thrown.red + S.thrown.gold;
  return total % 2 === 0 ? first : S.hammer;
}
function startEnd() {
  S.stones = []; S.thrown = { red: 0, gold: 0 }; S.delivered = null; S.counting = [];
  S.brushTrail = []; S.turn = nextThrower();
  beginTurn();
}
function startMatch() {
  S.score = { red: 0, gold: 0 }; S.endScores = []; S.end = 1; S.hammer = 'gold';
  startEnd();
  say('End 1 — rival has the hammer. Draw one to the button!', 3.4);
}
function beginTurn() {
  S.turn = nextThrower();
  S.charge = 0; S.sweep = 0; S.touched = false;
  if (S.turn === 'red') { S.mode = 'aim'; }
  else { S.mode = 'aiWait'; S.aiTimer = 0.9; }
}
function deliver(team, angle, power, spin) {
  const stone = makeStone(team, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * power; stone.vy = Math.sin(angle) * power; stone.spin = spin;
  S.stones.push(stone); S.delivered = stone; S.touched = false; S.sweep = 0;
  S.thrown[team]++;
  S.mode = 'slide';
  ensureAudio();
}
function finishShot() {
  setRumble(0);
  const hogged = applyHogRule(S.stones, S.delivered, S.touched);
  if (hogged) say('Hogged! Short of the far hog line — stone removed.', 3);
  S.delivered = null; S.sweep = 0;
  const sc = scoreEnd(S.stones);
  S.counting = sc.counting;
  if (S.thrown.red >= S.stonesPerEnd && S.thrown.gold >= S.stonesPerEnd) return finishEnd(sc);
  beginTurn();
}
function finishEnd(sc) {
  S.endScores.push({ red: sc.team === 'red' ? sc.points : 0, gold: sc.team === 'gold' ? sc.points : 0 });
  if (sc.team) {
    S.score[sc.team] += sc.points;
    S.hammer = sc.team === 'red' ? 'gold' : 'red'; // loser takes the hammer
    chime(sc.team === 'red');
  }
  S.mode = 'endSummary'; S.summaryTimer = 4.2;
  S.endResult = sc;
}
function afterSummary() {
  if (S.end >= S.ends && S.score.red !== S.score.gold) { S.mode = 'matchOver'; return; }
  if (S.end >= S.ends) { S.ends++; say('Tied — extra end!', 3); }
  S.end++;
  startEnd();
}

// ---- input ---------------------------------------------------------------
const keys = new Set();
let mouse = { x: VIEW.w * 0.72, y: VIEW.h / 2, down: false, lastX: 0, lastY: 0, wiggle: 0 };
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * VIEW.w / r.width, y: (e.clientY - r.top) * VIEW.h / r.height };
}
canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  mouse.wiggle = Math.min(1, mouse.wiggle + Math.hypot(p.x - mouse.lastX, p.y - mouse.lastY) / 260);
  mouse.lastX = p.x; mouse.lastY = p.y; mouse.x = p.x; mouse.y = p.y;
  if (S.mode === 'aim') {
    const w = screenToWorld(p.x, p.y);
    S.aimAngle = clamp(Math.atan2(w.y, Math.max(6, w.x - SHEET.hackX)), -0.085, 0.085);
  }
});
canvas.addEventListener('mousedown', (e) => { mouse.down = true; ensureAudio(); pressAction(); e.preventDefault(); });
window.addEventListener('mouseup', () => { mouse.down = false; releaseAction(); });
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code); ensureAudio();
  if (e.code === 'Space') { pressAction(); e.preventDefault(); }
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') S.spin = -1;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') S.spin = 1;
  if (e.code === 'KeyM') { S.muted = toggleMute(); say(S.muted ? 'Sound off' : 'Sound on', 1.2); }
  if (e.code === 'KeyR' && S.mode !== 'title') startMatch();
  if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    S.difficulty = Number(e.code.slice(-1));
    say(`Rival level: ${DIFFICULTY[S.difficulty].name}`, 1.6);
    if (S.mode === 'title') startMatch();
  }
  if (e.code === 'Enter' && (S.mode === 'title' || S.mode === 'matchOver')) startMatch();
  if (e.code === 'Enter' && S.mode === 'endSummary') afterSummary();
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') releaseAction();
});
function pressAction() {
  if (S.mode === 'title' || S.mode === 'matchOver') { startMatch(); return; }
  if (S.mode === 'endSummary') { afterSummary(); return; }
  if (S.mode === 'aim') { S.mode = 'charge'; S.charge = 0; S.chargeDir = 1; }
}
function releaseAction() {
  if (S.mode !== 'charge') return;
  const power = 1.05 + S.charge * 1.95; // guard weight to peel weight
  deliver('red', S.aimAngle, power, S.spin);
  S.lastShot = S.charge < 0.34 ? 'Guard weight' : S.charge < 0.62 ? 'Draw weight' : S.charge < 0.85 ? 'Hit weight' : 'Peel weight';
  say(`${S.lastShot} — sweep with mouse wiggle / hold S!`, 2.2);
}

// ---- update --------------------------------------------------------------
function update(dt) {
  S.time += dt;
  mouse.wiggle = Math.max(0, mouse.wiggle - dt * 2.4);
  for (const t of S.brushTrail) t.life -= dt * 0.35;
  S.brushTrail = S.brushTrail.filter((t) => t.life > 0);
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  S.particles = S.particles.filter((p) => p.life > 0);

  if (S.mode === 'charge') {
    S.charge += S.chargeDir * dt * 0.85;
    if (S.charge >= 1) { S.charge = 1; S.chargeDir = -1; }
    if (S.charge <= 0) { S.charge = 0; S.chargeDir = 1; }
  }
  if (S.mode === 'aiWait') {
    S.aiTimer -= dt;
    if (S.aiTimer <= 0) {
      const shot = chooseShot(S.stones, 'gold', DIFFICULTY[S.difficulty], rng, stonesLeft('gold'));
      S.lastShot = `Rival: ${SHOT_NAMES[shot.kind]}`;
      say(S.lastShot, 2);
      deliver('gold', shot.angle, shot.power, shot.spin);
    }
  }
  if (S.mode === 'slide') {
    const mine = S.delivered && S.delivered.team === 'red';
    const wantSweep = mine && (keys.has('KeyS') || mouse.down || mouse.wiggle > 0.25);
    S.sweep = clamp(S.sweep + (wantSweep ? dt * 5 : -dt * 3.5), 0, 1);
    if (S.sweep > 0.25 && S.delivered && speedOf(S.delivered) > 0.4 && rng() < dt * 9) swish();
    const events = stepStones(S.stones, dt, S.delivered, S.sweep);
    for (const ev of events) {
      if (ev.type === 'hit') {
        S.touched = true; clack(ev.power);
        for (let i = 0; i < 10; i++) S.particles.push({
          x: ev.x, y: ev.y, vx: (rng() - 0.5) * 1.6, vy: (rng() - 0.5) * 1.6, life: 0.45,
        });
      }
    }
    if (S.delivered && S.delivered.live && S.sweep > 0.15) {
      const d = S.delivered;
      S.brushTrail.push({ x: d.x + d.vx * 0.22, y: d.y + d.vy * 0.22, a: Math.atan2(d.vy, d.vx), life: 1 });
      if (S.brushTrail.length > 90) S.brushTrail.shift();
    }
    setRumble(S.delivered && S.delivered.live ? clamp(speedOf(S.delivered) / 3, 0, 1) : 0);
    if (!anyMoving(S.stones)) finishShot();
  }
  if (S.mode === 'endSummary') {
    S.summaryTimer -= dt;
    if (S.summaryTimer <= 0) afterSummary();
  }
}

// ---- draw ----------------------------------------------------------------
function drawAimGuide() {
  const power = S.mode === 'charge' ? 1.05 + S.charge * 1.95 : 2.05;
  const pts = previewPath(S.aimAngle, power, S.spin);
  g.save();
  g.fillStyle = 'rgba(255,255,255,0.9)';
  pts.forEach((p, i) => {
    if (i % 2) return;
    const { px, py } = worldToScreen(p.x, p.y);
    g.globalAlpha = 0.25 + 0.65 * (i / Math.max(1, pts.length));
    g.beginPath(); g.arc(px, py, 3.4, 0, 7); g.fill();
  });
  const last = pts[pts.length - 1];
  if (last) {
    const { px, py } = worldToScreen(last.x, last.y);
    g.globalAlpha = 1; g.strokeStyle = '#c62f3b'; g.lineWidth = 3;
    g.beginPath(); g.arc(px, py, 15, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(px - 20, py); g.lineTo(px + 20, py); g.moveTo(px, py - 20); g.lineTo(px, py + 20); g.stroke();
  }
  g.restore();
  drawStone(g, { id: 0, team: 'red', x: SHEET.hackX, y: 0, angle: S.spin * 0.6 }, { ghost: true });
}
function draw() {
  drawSheet(g, S.time);
  drawBrushTrail(g, S.brushTrail);
  if (S.mode === 'aim' || S.mode === 'charge') drawAimGuide();
  for (const s of S.stones) if (s.live) drawStone(g, s, { counting: S.counting.includes(s.id) });
  if (S.mode === 'slide' && S.delivered && S.delivered.live && S.sweep > 0.05) {
    const d = S.delivered;
    drawBroom(g, d.x + d.vx * 0.3, d.y + d.vy * 0.3, Math.atan2(d.vy, d.vx), S.sweep);
  }
  for (const p of S.particles) {
    const { px, py } = worldToScreen(p.x, p.y);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(px, py, 2.6, 0, 7); g.fill();
  }
  drawScoreboard(g, S);
  drawHouseInset(g, S.stones, S.counting);
  if (S.mode === 'aim' || S.mode === 'charge') drawWeightMeter(g, S.charge, S.spin);
  // Message line and controls hint.
  g.save(); g.textAlign = 'center';
  if (S.time < S.messageUntil && S.message) {
    g.font = '800 24px system-ui, sans-serif';
    const w = g.measureText(S.message).width + 44;
    g.fillStyle = 'rgba(8,20,36,0.88)';
    g.beginPath(); g.roundRect((VIEW.w - w) / 2, 126, w, 42, 12); g.fill();
    g.fillStyle = '#ffd75e'; g.fillText(S.message, VIEW.w / 2, 155);
  }
  g.fillStyle = 'rgba(220,236,246,0.85)'; g.font = '600 15px system-ui, sans-serif'; g.textAlign = 'left';
  const hint = S.mode === 'slide' && S.delivered && S.delivered.team === 'red'
    ? 'SWEEP! Wiggle the mouse or hold S — sweeping carries it farther and straighter'
    : 'Mouse aim · A/D curl · hold SPACE for weight · sweep while it slides · 1/2/3 rival · M sound · R restart';
  g.fillText(hint, 46, 706);
  g.restore();

  if (S.mode === 'title') drawBanner(g, 'HOUSE & HAMMER', [
    'A complete curling match: 4 ends, 8 stones each, hammer to the loser.',
    'Aim with the mouse, set curl with A/D, hold SPACE for weight.',
    'Then sweep — brushing bends the line and carries the stone.',
    `Rival level ${DIFFICULTY[S.difficulty].name} (keys 1 / 2 / 3)`,
    'Click or press Enter to throw the first stone',
  ]);
  if (S.mode === 'endSummary' && S.endResult) {
    const sc = S.endResult;
    drawBanner(g, `END ${S.end} COMPLETE`, [
      sc.team ? `${TEAMS[sc.team].name} scores ${sc.points}` : 'Blank end — no score, hammer stays',
      `Match:  YOU ${S.score.red}  —  ${S.score.gold} RIVAL`,
      S.end >= S.ends ? 'Final end played…' : `${TEAMS[S.hammer].name} takes the hammer into end ${S.end + 1}`,
      'Click to continue',
    ], sc.team === 'red' ? '#7ee2a8' : '#ffd75e');
  }
  if (S.mode === 'matchOver') {
    const won = S.score.red > S.score.gold;
    drawBanner(g, won ? '🏆 YOU WIN THE MATCH' : 'RIVAL TAKES THE MATCH', [
      `Final:  YOU ${S.score.red}  —  ${S.score.gold} RIVAL`,
      'Ends: ' + S.endScores.map((e, i) => `${i + 1}: ${e.red}-${e.gold}`).join('   '),
      'Click or press Enter for a rematch',
    ], won ? '#7ee2a8' : '#ff7a72');
  }
}

// Deterministic scenes for screenshots (?shot=cover|aim|house|title):
// real game state, arranged mid-end so every screenshot shows the sport.
function stageShot(kind) {
  startMatch();
  S.end = 3; S.score = { red: 4, gold: 3 }; S.hammer = 'red';
  const put = (team, x, y, angle = 0.4) => {
    const s = makeStone(team, x, y); s.angle = angle; S.stones.push(s); S.thrown[team]++;
    return s;
  };
  put('gold', SHEET.teeX - 0.25, 0.32); put('red', SHEET.teeX + 0.42, -0.5);
  put('red', SHEET.teeX - 1.05, 0.85); put('gold', SHEET.teeX + 0.9, 0.75);
  put('gold', SHEET.teeX - 2.9, -0.35); put('red', SHEET.teeX - 3.6, 0.55);
  S.counting = scoreEnd(S.stones).counting; S.message = ''; S.messageUntil = 0;
  if (kind === 'aim') { S.mode = 'charge'; S.charge = 0.52; S.aimAngle = -0.018; S.spin = 1; S.turn = 'red'; }
  else if (kind === 'house') {
    put('red', SHEET.teeX - 0.12, -0.18); put('gold', SHEET.teeX + 1.35, -0.95);
    S.counting = scoreEnd(S.stones).counting;
    S.score = { red: 5, gold: 3 }; S.hammer = 'gold'; S.mode = 'endSummary'; S.endResult = scoreEnd(S.stones); S.summaryTimer = 999;
  } else if (kind === 'title') { S.mode = 'title'; }
  else { // cover: your stone sliding in, broom down, brush trail behind it
    const d = put('red', SHEET.teeX - 5.4, 0.62, 0.9);
    d.vx = 1.5; d.vy = -0.16; d.spin = 1; d.moving = true;
    S.delivered = d; S.mode = 'slide'; S.sweep = 0.95; S.turn = 'red';
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      S.brushTrail.push({ x: SHEET.teeX - 9.6 + t * 4.6, y: 1.25 - t * 0.55, a: -0.12, life: 0.35 + t * 0.65 });
    }
    say('Sweep! Carry it to the button — hammer stone coming', 999);
  }
}
if (params.get('shot')) stageShot(params.get('shot'));
else { S.mode = 'title'; stageShot('title'); S.mode = 'title'; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!params.get('shot')) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

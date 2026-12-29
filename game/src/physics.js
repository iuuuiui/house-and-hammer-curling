// Stone physics: sliding friction, curl from spin, elastic collisions,
// sweeping (less friction, straighter line) and end scoring.
import { SHEET, PHYSICS, clamp, dist } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return { id: nextId++, team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, live: true, moving: false };
}
export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const inHouse = (s) => dist(s.x, s.y, SHEET.teeX, 0) <= SHEET.houseR + SHEET.stoneR;

// Advance every live stone by dt seconds. sweep = 0..1 brushing strength on
// the delivered stone only. Returns collision events for sound/particles.
export function stepStones(stones, dt, delivered, sweep) {
  const events = [];
  const sub = 4, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (!s.live) continue;
      const sp = speedOf(s);
      if (sp <= 0) { s.moving = false; continue; }
      s.moving = true;
      const swept = s === delivered && sweep > 0;
      const fric = swept ? PHYSICS.friction + (PHYSICS.sweptFriction - PHYSICS.friction) * sweep
                         : PHYSICS.friction;
      // Curl: lateral acceleration perpendicular to travel, stronger late.
      const curlAccel = PHYSICS.curl * s.spin * clamp(1.15 - sp / 3.2, 0.25, 1) * (swept ? 1 - 0.55 * sweep : 1);
      const px = -s.vy / sp, py = s.vx / sp;
      s.vx += px * curlAccel * h;
      s.vy += py * curlAccel * h;
      const nsp = Math.max(0, speedOf(s) - fric * h);
      if (nsp <= PHYSICS.stopSpeed && sp < 0.12) { s.vx = 0; s.vy = 0; s.moving = false; }
      else { const f = nsp / speedOf(s); s.vx *= f; s.vy *= f; }
      s.x += s.vx * h; s.y += s.vy * h;
      s.angle += s.spin * h * 1.6;
      // Out of play: past the back line, or off the side of the sheet.
      if (s.x > SHEET.backX + SHEET.stoneR || Math.abs(s.y) > SHEET.width / 2 + SHEET.stoneR || s.x < 0.4) {
        s.live = false; s.vx = 0; s.vy = 0; s.moving = false;
        events.push({ type: 'out', stone: s });
      }
    }
    // Pairwise collisions, equal mass, slight energy loss, spin transfer.
    for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue;
      const impulse = -(1 + PHYSICS.restitution) / 2 * along;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      const spinKick = clamp((a.spin - b.spin) * 0.25, -0.4, 0.4);
      a.spin -= spinKick; b.spin += spinKick;
      events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.abs(along) });
    }
  }
  return events;
}

export const anyMoving = (stones) => stones.some((s) => s.live && speedOf(s) > 0.01);

// Stones short of the far hog line that never touched anything are removed
// (hog-line violation), unless they sit in the house side of the line.
export function applyHogRule(stones, delivered, touched) {
  if (!delivered || !delivered.live || touched) return false;
  if (delivered.x - SHEET.stoneR < SHEET.hogFarX && !inHouse(delivered)) {
    delivered.live = false;
    return true;
  }
  return false;
}

// Score an end: only the team owning the closest stone scores, one point
// per stone closer than the opponent's best. Returns {team, points, counting}.
export function scoreEnd(stones) {
  const live = stones.filter((s) => s.live && inHouse(s))
    .map((s) => ({ s, d: dist(s.x, s.y, SHEET.teeX, 0) }))
    .sort((a, b) => a.d - b.d);
  if (!live.length) return { team: null, points: 0, counting: [] };
  const winner = live[0].s.team;
  const oppBest = live.find((e) => e.s.team !== winner);
  const counting = live.filter((e) => e.s.team === winner && (!oppBest || e.d < oppBest.d));
  return { team: winner, points: counting.length, counting: counting.map((e) => e.s.id) };
}

// Fast-forward a cloned position to rest; used by the AI and the aim preview.
export function simulate(stones, delivered, sweepPlan = () => 0) {
  const clone = stones.map((s) => ({ ...s }));
  const mine = clone.find((s) => s.id === delivered.id);
  let touched = false, t = 0;
  while (anyMoving(clone) && t < 30) {
    const ev = stepStones(clone, 1 / 30, mine, sweepPlan(t, mine));
    if (ev.some((e) => e.type === 'hit')) touched = true;
    t += 1 / 30;
  }
  applyHogRule(clone, mine, touched);
  return clone;
}

// Predicted resting path of a fresh delivery, for the dotted aim line.
export function previewPath(angle, power, spin) {
  const stone = makeStone('red', SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * power; stone.vy = Math.sin(angle) * power; stone.spin = spin;
  const pts = [{ x: stone.x, y: stone.y }];
  let t = 0;
  while (speedOf(stone) > 0.01 && t < 30) {
    stepStones([stone], 1 / 20, stone, 0);
    if (!stone.live) break;
    pts.push({ x: stone.x, y: stone.y });
    t += 1 / 20;
  }
  return pts;
}

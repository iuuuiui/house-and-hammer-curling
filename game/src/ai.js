// The rival skip: tries candidate draws, guards and take-outs by simulating
// each one to rest, then plays the shot that leaves the best house.
import { SHEET, clamp } from './config.js';
import { makeStone, simulate, scoreEnd, inHouse } from './physics.js';

// Value of a finished position from `team`'s point of view.
function evaluate(stones, team, lastStone) {
  const sc = scoreEnd(stones);
  let v = 0;
  if (sc.team === team) v += sc.points * 10;
  else if (sc.team) v -= sc.points * 10;
  // Guards and buried stones have quiet value even when they do not score.
  for (const s of stones) {
    if (!s.live) continue;
    const d = Math.hypot(s.x - SHEET.teeX, s.y);
    const mine = s.team === team ? 1 : -1;
    if (inHouse(s)) v += mine * Math.max(0, 3.2 - d * 1.5);
    else if (s.x > SHEET.hogFarX - 3.4 && s.x < SHEET.teeX - SHEET.houseR && Math.abs(s.y) < 1.1)
      v += mine * 1.1; // a guard in front of the house
  }
  if (lastStone) v *= 1.25; // hammer stone: press the advantage
  return v;
}

export function chooseShot(stones, team, difficulty, rng, stonesLeft) {
  const targets = [];
  const oppInHouse = stones.filter((s) => s.live && s.team !== team && inHouse(s));
  const myInHouse = stones.filter((s) => s.live && s.team === team && inHouse(s));
  // Draws to spots around the button, biased to open ice.
  for (const [tx, ty] of [[0, 0], [-0.7, 0.55], [-0.7, -0.55], [0.55, 0.6], [0.55, -0.6], [-1.25, 0], [0, 1.05], [0, -1.05]])
    targets.push({ x: SHEET.teeX + tx, y: ty, kind: 'draw' });
  // Guards when ahead in the house or early in the end.
  if (myInHouse.length >= oppInHouse.length || stonesLeft > 5)
    for (const gy of [-0.45, 0, 0.45]) targets.push({ x: SHEET.teeX - SHEET.houseR - 1.15, y: gy, kind: 'guard' });
  // Take-outs on every opposing stone that matters.
  for (const s of oppInHouse) targets.push({ x: s.x, y: s.y, kind: 'takeout' });

  let best = null;
  const tries = Math.max(12, Math.floor(difficulty.aiCandidates / Math.max(1, targets.length)) * targets.length);
  for (let i = 0; i < tries; i++) {
    const t = targets[i % targets.length];
    const spin = rng() < 0.5 ? -1 : 1;
    // Aim wide of the target; curl brings the stone back onto it.
    const curlOffset = t.kind === 'takeout' ? 0.2 : 0.26;
    const aimY = t.y - spin * curlOffset + (rng() - 0.5) * 0.22;
    const angle = Math.atan2(aimY, t.x - SHEET.hackX);
    // Weight: distance the stone must travel, from v^2 = 2 * friction * d.
    const travel = Math.hypot(t.x - SHEET.hackX, t.y);
    const extra = t.kind === 'takeout' ? 1.15 + rng() * 0.5 : t.kind === 'guard' ? -0.4 : 0.12;
    const power = Math.sqrt(2 * 0.105 * Math.max(4, travel + extra)) * (0.985 + rng() * 0.03);
    const stone = makeStone(team, SHEET.hackX, 0);
    stone.vx = Math.cos(angle) * power; stone.vy = Math.sin(angle) * power; stone.spin = spin;
    const endState = simulate([...stones, stone], stone);
    const value = evaluate(endState, team, stonesLeft === 1) + rng() * 0.6;
    if (!best || value > best.value) best = { angle, power, spin, kind: t.kind, value };
  }
  // Execution error: the skip is good, not perfect.
  best.angle += (rng() - 0.5) * 2 * difficulty.aiError * 0.09;
  best.power *= 1 + (rng() - 0.5) * 2 * difficulty.aiError;
  best.power = clamp(best.power, 1.4, 4.4);
  return best;
}

export const SHOT_NAMES = {
  draw: 'Draw to the house',
  guard: 'Guard out front',
  takeout: 'Take-out!',
};

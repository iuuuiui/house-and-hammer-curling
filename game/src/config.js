// House & Hammer — sheet geometry and tuning, in one place.
// World units are metres on a shortened club sheet; the renderer scales them.
export const SHEET = {
  length: 26,          // hack to back boards
  width: 9.0,         // real sheet width
  hackX: 1.4,
  hogNearX: 5.0,       // stone must cross this to stay in play
  hogFarX: 20.8,
  teeX: 22.6,          // centre of the house
  backX: 23.9,
  houseR: 1.83,        // 12-foot ring radius
  stoneR: 0.145,
};
export const MATCH = { ends: 4, stonesPerEnd: 8 };
export const PHYSICS = {
  friction: 0.105,     // m/s^2 on clean ice
  sweptFriction: 0.062,
  curl: 0.017,         // lateral accel at full spin, grows as stone slows
  restitution: 0.92,
  stopSpeed: 0.035,
};
export const TEAMS = {
  red:   { id: 'red',   name: 'YOU',  label: 'Red',  main: '#c62f3b', dark: '#7e1620', light: '#ff7a72' },
  gold:  { id: 'gold',  name: 'RIVAL', label: 'Gold', main: '#e8a812', dark: '#8a5d00', light: '#ffd75e' },
};
export const DIFFICULTY = {
  1: { name: 'Club',   aiError: 0.055, aiCandidates: 26 },
  2: { name: 'League', aiError: 0.032, aiCandidates: 44 },
  3: { name: 'Final',  aiError: 0.016, aiCandidates: 72 },
};
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

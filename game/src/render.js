// All drawing: the sheet from above, house rings, granite stones with
// handles, brush trails, scoreboard with end/hammer, weight meter, overlays.
import { SHEET, TEAMS, clamp } from './config.js';

export const VIEW = { w: 1280, h: 720, sheetX: 46, sheetY: 118, sheetW: 1188, sheetH: 452 };
export const worldToScreen = (x, y) => ({
  px: VIEW.sheetX + (x / SHEET.length) * VIEW.sheetW,
  py: VIEW.sheetY + VIEW.sheetH / 2 + (y / SHEET.width) * VIEW.sheetH,
});
export const screenToWorld = (px, py) => ({
  x: ((px - VIEW.sheetX) / VIEW.sheetW) * SHEET.length,
  y: ((py - VIEW.sheetY - VIEW.sheetH / 2) / VIEW.sheetH) * SHEET.width,
});
const sx = (m) => (m / SHEET.length) * VIEW.sheetW;   // metres to px, x
const sy = (m) => (m / SHEET.width) * VIEW.sheetH;    // metres to px, y

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export function drawSheet(g, time) {
  // Arena backdrop: dark boards, crowd dots, banners.
  const bg = g.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, '#0d1b2e'); bg.addColorStop(0.55, '#132a45'); bg.addColorStop(1, '#0a1626');
  g.fillStyle = bg; g.fillRect(0, 0, VIEW.w, VIEW.h);
  for (let i = 0; i < 260; i++) {
    const x = (i * 173.3) % VIEW.w, y = 8 + ((i * 97.7) % 78);
    g.fillStyle = `hsla(${(i * 47) % 360},45%,${52 + (i % 5) * 7}%,0.5)`;
    g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 88, VIEW.w, 3);
  // Ice slab with a soft shadow and pebbled texture.
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10;
  const ice = g.createLinearGradient(VIEW.sheetX, VIEW.sheetY, VIEW.sheetX, VIEW.sheetY + VIEW.sheetH);
  ice.addColorStop(0, '#eef6fb'); ice.addColorStop(0.5, '#dcecf6'); ice.addColorStop(1, '#c9dfef');
  g.fillStyle = ice;
  roundRect(g, VIEW.sheetX, VIEW.sheetY, VIEW.sheetW, VIEW.sheetH, 18); g.fill();
  g.restore();
  g.save();
  roundRect(g, VIEW.sheetX, VIEW.sheetY, VIEW.sheetW, VIEW.sheetH, 18); g.clip();
  for (let i = 0; i < 900; i++) {
    const x = VIEW.sheetX + ((i * 271.7) % VIEW.sheetW);
    const y = VIEW.sheetY + ((i * 149.3) % VIEW.sheetH);
    g.fillStyle = i % 3 ? 'rgba(255,255,255,0.35)' : 'rgba(140,180,215,0.28)';
    g.fillRect(x, y, 2.2, 2.2);
  }
  // Skate scuffs and centre sheen.
  g.strokeStyle = 'rgba(255,255,255,0.30)'; g.lineWidth = 26;
  g.beginPath(); g.moveTo(VIEW.sheetX, VIEW.sheetY + VIEW.sheetH / 2);
  g.lineTo(VIEW.sheetX + VIEW.sheetW, VIEW.sheetY + VIEW.sheetH / 2); g.stroke();
  const line = (x, colour, w = 3) => {
    const p = worldToScreen(x, 0);
    g.strokeStyle = colour; g.lineWidth = w;
    g.beginPath(); g.moveTo(p.px, VIEW.sheetY + 6); g.lineTo(p.px, VIEW.sheetY + VIEW.sheetH - 6); g.stroke();
  };
  line(SHEET.hogNearX, 'rgba(198,47,59,0.75)', 5);
  line(SHEET.hogFarX, 'rgba(198,47,59,0.75)', 5);
  line(SHEET.backX, 'rgba(30,60,95,0.8)', 4);
  line(SHEET.teeX, 'rgba(30,60,95,0.35)', 2);
  // Centre line.
  g.strokeStyle = 'rgba(30,60,95,0.30)'; g.lineWidth = 2; g.setLineDash([10, 8]);
  g.beginPath(); g.moveTo(VIEW.sheetX + 8, VIEW.sheetY + VIEW.sheetH / 2);
  g.lineTo(VIEW.sheetX + VIEW.sheetW - 8, VIEW.sheetY + VIEW.sheetH / 2); g.stroke();
  g.setLineDash([]);
  // House rings: 12ft blue, 8ft white, 4ft red, button.
  const tee = worldToScreen(SHEET.teeX, 0);
  const ring = (r, colour) => {
    g.fillStyle = colour; g.beginPath();
    g.ellipse(tee.px, tee.py, sx(r), sy(r), 0, 0, 7); g.fill();
  };
  ring(SHEET.houseR, '#2e6fb7'); ring(1.22, '#f4f9fc'); ring(0.61, '#c62f3b'); ring(0.15, '#f4f9fc');
  g.strokeStyle = 'rgba(20,45,75,0.45)'; g.lineWidth = 2;
  for (const r of [SHEET.houseR, 1.22, 0.61]) {
    g.beginPath(); g.ellipse(tee.px, tee.py, sx(r), sy(r), 0, 0, 7); g.stroke();
  }
  // Hack: two footholds the thrower pushes from.
  const hack = worldToScreen(SHEET.hackX, 0);
  g.fillStyle = '#24425f';
  for (const dy of [-16, 16]) { roundRect(g, hack.px - 16, hack.py + dy - 6, 32, 12, 5); g.fill(); }
  g.fillStyle = 'rgba(30,60,95,0.75)';
  g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('HOG LINE', worldToScreen(SHEET.hogFarX, 0).px, VIEW.sheetY + 22);
  g.fillText('BACK LINE', worldToScreen(SHEET.backX, 0).px, VIEW.sheetY + VIEW.sheetH - 12);
  g.fillText('HACK', hack.px, hack.py + 52);
  g.restore();
  // Boards.
  g.strokeStyle = '#e8a812'; g.lineWidth = 4;
  roundRect(g, VIEW.sheetX - 3, VIEW.sheetY - 3, VIEW.sheetW + 6, VIEW.sheetH + 6, 20); g.stroke();
  void time;
}

export function drawStone(g, s, opts = {}) {
  const { px, py } = worldToScreen(s.x, s.y);
  const r = Math.max(11, sy(SHEET.stoneR));
  const team = TEAMS[s.team];
  g.save();
  if (opts.ghost) g.globalAlpha = 0.55;
  g.fillStyle = 'rgba(20,45,75,0.30)';
  g.beginPath(); g.ellipse(px + 3, py + r * 0.55, r * 0.95, r * 0.42, 0, 0, 7); g.fill();
  const granite = g.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.15, px, py, r);
  granite.addColorStop(0, '#9fb2c2'); granite.addColorStop(0.55, '#5d7184'); granite.addColorStop(1, '#33465a');
  g.fillStyle = granite;
  g.beginPath(); g.ellipse(px, py, r, r * 0.92, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(15,30,48,0.65)'; g.lineWidth = 2; g.stroke();
  // Speckled granite.
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + s.id, d = r * (0.25 + ((i * 37) % 60) / 100);
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(10,20,35,0.35)';
    g.fillRect(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.9, 2, 2);
  }
  // Coloured top and the handle, turning with the stone's spin.
  g.fillStyle = team.main;
  g.beginPath(); g.ellipse(px, py, r * 0.62, r * 0.57, 0, 0, 7); g.fill();
  g.fillStyle = team.light;
  g.beginPath(); g.ellipse(px - r * 0.18, py - r * 0.2, r * 0.3, r * 0.24, -0.5, 0, 7); g.fill();
  g.save(); g.translate(px, py); g.rotate(s.angle);
  g.strokeStyle = team.dark; g.lineWidth = Math.max(4, r * 0.24); g.lineCap = 'round';
  g.beginPath(); g.moveTo(-r * 0.42, 0); g.lineTo(r * 0.42, 0); g.stroke();
  g.fillStyle = '#20344a';
  g.beginPath(); g.arc(-r * 0.42, 0, r * 0.14, 0, 7); g.arc(r * 0.42, 0, r * 0.14, 0, 7); g.fill();
  g.restore();
  if (opts.counting) {
    g.strokeStyle = '#ffd75e'; g.lineWidth = 3; g.setLineDash([6, 5]);
    g.beginPath(); g.ellipse(px, py, r + 6, (r + 6) * 0.92, 0, 0, 7); g.stroke(); g.setLineDash([]);
  }
  g.restore();
}

// Brush trail: swept streaks left on the ice plus the broom itself.
export function drawBrushTrail(g, trail) {
  for (const t of trail) {
    const { px, py } = worldToScreen(t.x, t.y);
    g.save(); g.translate(px, py); g.rotate(t.a);
    g.globalAlpha = clamp(t.life, 0, 1) * 0.5;
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo(-14, i * 7); g.lineTo(16, i * 7 + (i % 2 ? 3 : -3)); g.stroke();
    }
    g.restore();
  }
}
export function drawBroom(g, x, y, angle, sweep) {
  if (sweep <= 0.02) return;
  const { px, py } = worldToScreen(x, y);
  g.save(); g.translate(px, py); g.rotate(angle);
  g.globalAlpha = 0.35 + sweep * 0.65;
  g.strokeStyle = '#8a5a2b'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(6, 0); g.lineTo(58, -34); g.stroke();
  g.fillStyle = '#e8a812';
  roundRect(g, -8, -26, 22, 52, 6); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 7; i++) g.fillRect(-6, -24 + i * 7, 18, 3);
  g.restore();
}

export function drawScoreboard(g, state) {
  const y = 96;
  g.save();
  g.fillStyle = 'rgba(8,20,36,0.88)';
  roundRect(g, 46, y - 62, 560, 54, 12); g.fill();
  g.strokeStyle = 'rgba(255,215,94,0.55)'; g.lineWidth = 2; g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  const cell = (x, team, score, hammer, turn) => {
    g.fillStyle = TEAMS[team].main;
    g.beginPath(); g.arc(x + 18, y - 35, 12, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '800 19px system-ui, sans-serif';
    g.fillText(TEAMS[team].name, x + 38, y - 35);
    g.font = '900 30px system-ui, sans-serif';
    g.fillText(String(score), x + 118, y - 34);
    if (hammer) {
      g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#ffd75e';
      g.fillText('🔨 HAMMER', x + 152, y - 35);
    }
    if (turn) { g.fillStyle = '#7ee2a8'; g.beginPath(); g.arc(x + 18, y - 35, 16, 0, 7); g.strokeStyle = '#7ee2a8'; g.lineWidth = 3; g.stroke(); }
  };
  cell(58, 'red', state.score.red, state.hammer === 'red', state.turn === 'red');
  cell(330, 'gold', state.score.gold, state.hammer === 'gold', state.turn === 'gold');
  // End indicator and stones remaining, right side.
  g.fillStyle = 'rgba(8,20,36,0.88)';
  roundRect(g, 842, y - 62, 392, 54, 12); g.fill();
  g.strokeStyle = 'rgba(255,215,94,0.55)'; g.stroke();
  g.fillStyle = '#fff'; g.font = '800 20px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(`END ${state.end} / ${state.ends}`, 950, y - 35);
  for (let i = 0; i < state.stonesPerEnd; i++) {
    for (const [team, yy] of [['red', y - 48], ['gold', y - 24]]) {
      const thrown = state.thrown[team] > i;
      g.globalAlpha = thrown ? 0.22 : 1;
      g.fillStyle = TEAMS[team].main;
      g.beginPath(); g.arc(1046 + i * 21, yy, 8, 0, 7); g.fill();
      g.globalAlpha = 1;
    }
  }
  g.restore();
}

// House zoom inset so guards and buried stones stay readable.
export function drawHouseInset(g, stones, countingIds) {
  const x = 1010, y = 592, w = 224, h = 112;
  g.save();
  g.fillStyle = 'rgba(8,20,36,0.9)'; roundRect(g, x, y, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(255,215,94,0.55)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#dcecf6'; roundRect(g, x + 8, y + 24, w - 16, h - 32, 8); g.fill();
  const cx = x + w / 2, cy = y + 24 + (h - 32) / 2, scale = 21;
  const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r * scale, 0, 7); g.fill(); };
  ring(SHEET.houseR, '#2e6fb7'); ring(1.22, '#f4f9fc'); ring(0.61, '#c62f3b'); ring(0.15, '#f4f9fc');
  for (const s of stones) {
    if (!s.live || s.x < SHEET.teeX - 3.4) continue;
    const px = cx + (s.x - SHEET.teeX) * scale, py = cy + s.y * scale;
    if (px < x + 12 || px > x + w - 12 || py < y + 28 || py > y + h - 12) continue;
    g.fillStyle = TEAMS[s.team].main;
    g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill();
    g.strokeStyle = countingIds.includes(s.id) ? '#ffd75e' : '#20344a'; g.lineWidth = 2; g.stroke();
  }
  g.fillStyle = '#fff'; g.font = '800 13px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('HOUSE CAM', cx, y + 15);
  g.restore();
}

export function drawWeightMeter(g, charge, spin) {
  const x = 46, y = 600, w = 620, h = 30;
  g.save();
  g.fillStyle = 'rgba(8,20,36,0.9)'; roundRect(g, x, y - 26, w, 86, 12); g.fill();
  g.strokeStyle = 'rgba(255,215,94,0.5)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#fff'; g.font = '800 14px system-ui, sans-serif'; g.textAlign = 'left';
  g.fillText('WEIGHT — hold SPACE / mouse, release to deliver', x + 14, y - 10);
  const zones = [[0, 0.34, '#5b8cc0', 'GUARD'], [0.34, 0.62, '#43b581', 'DRAW'], [0.62, 0.85, '#e8a812', 'HIT'], [0.85, 1, '#c62f3b', 'PEEL']];
  for (const [a, b, c, label] of zones) {
    g.fillStyle = c; g.globalAlpha = 0.85;
    g.fillRect(x + 14 + a * (w - 28), y + 4, (b - a) * (w - 28), h - 8);
    g.globalAlpha = 1; g.fillStyle = '#0d1b2e'; g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(label, x + 14 + ((a + b) / 2) * (w - 28), y + 19);
  }
  if (charge > 0) {
    const px = x + 14 + clamp(charge, 0, 1) * (w - 28);
    g.fillStyle = '#fff'; g.fillRect(px - 3, y, 6, h);
    g.beginPath(); g.moveTo(px - 8, y - 2); g.lineTo(px + 8, y - 2); g.lineTo(px, y + 8); g.fill();
  }
  g.fillStyle = '#ffd75e'; g.font = '800 15px system-ui, sans-serif'; g.textAlign = 'right';
  g.fillText(spin < 0 ? 'CURL ⟲ in-turn (A/D)' : 'CURL ⟳ out-turn (A/D)', x + w - 14, y - 10);
  g.restore();
}

export function drawBanner(g, title, lines, accent = '#ffd75e') {
  g.save();
  g.fillStyle = 'rgba(6,16,30,0.72)'; g.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 680, h = 150 + lines.length * 34, x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  g.fillStyle = 'rgba(10,26,46,0.97)'; roundRect(g, x, y, w, h, 20); g.fill();
  g.strokeStyle = accent; g.lineWidth = 3; g.stroke();
  g.textAlign = 'center'; g.fillStyle = accent;
  g.font = '900 44px system-ui, sans-serif';
  g.fillText(title, VIEW.w / 2, y + 66);
  g.fillStyle = '#eaf3fb'; g.font = '600 21px system-ui, sans-serif';
  lines.forEach((line, i) => g.fillText(line, VIEW.w / 2, y + 116 + i * 34));
  g.restore();
}

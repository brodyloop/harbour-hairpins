// render.js — everything the player sees: night harbour, asphalt, kerbs,
// containers and cranes, the four cars by silhouette, skid marks and sparks,
// and a HUD that stays off the road (criterion 4).
import { RACE } from './config.js';
import { player, playerPosition, standings, fmtTime, speedKmh } from './game.js';

const ZOOM = 0.62;
const VIEW_W = 1280, VIEW_H = 720;

// Container stacks and cranes placed clear of the asphalt (hand-checked
// against the control points: infield y 800-1150, aprons outside the loop).
const CONTAINERS = [
  [880, 880, 150, 46, '#c94f2e', 0.1], [1060, 880, 150, 46, '#2e7dc9', -0.06],
  [880, 950, 150, 46, '#3fae6a', -0.04], [1240, 900, 150, 46, '#c9a12e', 0.12],
  [1420, 900, 150, 46, '#8a5fc9', -0.1], [1420, 970, 150, 46, '#c94f2e', 0.05],
  [100, 1600, 170, 50, '#2e7dc9', 0.03], [300, 1600, 170, 50, '#c9a12e', -0.02],
  [2100, 1600, 170, 50, '#3fae6a', 0.06], [2300, 1600, 170, 50, '#c94f2e', -0.05],
  [150, 250, 170, 50, '#8a5fc9', 0.08], [2350, 250, 170, 50, '#2e7dc9', -0.07],
  [1150, 1650, 170, 50, '#c94f2e', 0.0], [700, 230, 170, 50, '#3fae6a', 0.04],
];
const CRANES = [
  [620, 280, 1], [1500, 250, -1], [2050, 280, 1], [200, 1650, -1], [1900, 1640, 1],
];

export function render(ctx, game) {
  const p = player(game);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  const cx = VIEW_W / 2, cy = VIEW_H / 2;
  ctx.setTransform(ZOOM, 0, 0, ZOOM, cx - p.x * ZOOM, cy - p.y * ZOOM);
  drawHarbour(ctx, game);
  drawTrack(ctx, game);
  drawSkids(ctx, game);
  drawDust(ctx, game);
  for (const car of standings(game).slice().reverse()) drawCar(ctx, car);
  drawSparks(ctx, game);
  ctx.restore();
  drawSpeedLines(ctx, game);
  drawHUD(ctx, game);
}

function drawHarbour(ctx, game) {
  const { w, h } = { w: 2600, h: 1800 };
  // Water: dark harbour water with faint swell lines.
  ctx.fillStyle = '#0a1a2e';
  ctx.fillRect(-400, -400, w + 800, h + 800);
  ctx.strokeStyle = 'rgba(90,160,220,0.10)';
  ctx.lineWidth = 3;
  for (let y = -200; y < h + 200; y += 90) {
    ctx.beginPath();
    for (let x = -300; x < w + 300; x += 120) {
      const yy = y + Math.sin(x * 0.01 + y) * 8;
      x === -300 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Concrete apron under the whole terminal.
  ctx.fillStyle = '#232a33';
  ctx.fillRect(60, 60, w - 120, h - 120);
  ctx.strokeStyle = '#39424e';
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 60, w - 120, h - 120);
  // Containers and cranes.
  for (const [x, y, cw, ch, color, rot] of CONTAINERS) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = color; ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * cw / 8, -ch / 2); ctx.lineTo(i * cw / 8, ch / 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(-cw / 2, -ch / 2, cw, ch);
    ctx.restore();
  }
  for (const [x, y, dir] of CRANES) drawCrane(ctx, x, y, dir);
}

function drawCrane(ctx, x, y, dir) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1);
  ctx.strokeStyle = '#e8b23a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  // Mast and jib only — no cross-bracing, so it reads as a crane at a glance.
  ctx.beginPath(); ctx.moveTo(-40, 90); ctx.lineTo(-40, -90); ctx.lineTo(150, -90); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-40, -90); ctx.lineTo(-95, -40); ctx.stroke();
  ctx.fillStyle = '#e8b23a';
  ctx.fillRect(60, -78, 26, 34);
  ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(73, -44); ctx.lineTo(73, 10); ctx.stroke();
  ctx.fillStyle = '#c94f2e';
  ctx.fillRect(58, 10, 30, 26);
  ctx.restore();
}

function trackPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function edgePoints(track, side) {
  const hw = RACE.trackHalfWidth;
  return track.samples.map((s) => {
    const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
    return { x: s.x + nx * hw * side, y: s.y + ny * hw * side };
  });
}

function drawTrack(ctx, game) {
  const track = game.track;
  const pts = track.samples;
  // Asphalt.
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  trackPath(ctx, pts);
  ctx.strokeStyle = '#2e333b'; ctx.lineWidth = RACE.trackHalfWidth * 2; ctx.stroke();
  // Centre dashes.
  trackPath(ctx, pts);
  ctx.strokeStyle = 'rgba(230,235,240,0.35)'; ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]); ctx.stroke(); ctx.setLineDash([]);
  // Edge lines.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const edge = edgePoints(track, side);
    ctx.moveTo(edge[0].x, edge[0].y);
    for (let i = 1; i < edge.length; i++) ctx.lineTo(edge[i].x, edge[i].y);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(240,244,248,0.85)'; ctx.lineWidth = 4; ctx.stroke();
  }
  // Red/white kerbs where the track bends hard — the hairpins read at once.
  for (let i = 0; i < pts.length; i += 2) {
    if (pts[i].curv < 0.018) continue;
    const col = (Math.floor(i / 6) % 2 === 0) ? '#e23b2e' : '#f2f2f2';
    for (const side of [-1, 1]) {
      const e = edgePoints(track, side);
      const a = e[i], b = e[(i + 2) % e.length];
      ctx.strokeStyle = col; ctx.lineWidth = 12; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // Tyre stacks guarding the two hairpins.
  tyreStack(ctx, 2260, 1330); tyreStack(ctx, 2320, 1000);
  tyreStack(ctx, 300, 560); tyreStack(ctx, 420, 380);
  drawGantry(ctx, game);
}

function tyreStack(ctx, x, y) {
  ctx.fillStyle = '#14171c';
  for (const [dx, dy] of [[-14, 0], [14, 0], [0, -14], [0, 14]]) {
    ctx.beginPath(); ctx.arc(x + dx, y + dy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a4048'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.fillStyle = '#e8b23a';
  ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
}

function drawGantry(ctx, game) {
  const s = game.track.samples[0];
  const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
  const hw = RACE.trackHalfWidth;
  ctx.save();
  ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  // Checkered finish band across the asphalt.
  const sq = 14, rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < Math.ceil(hw * 2 / sq); i++) {
      ctx.fillStyle = (i + r) % 2 === 0 ? '#f5f5f5' : '#111';
      ctx.fillRect(-sq / 2 + r * sq - sq, -hw + i * sq, sq, sq);
    }
  }
  // Posts and the banner overhead, spanning across the track (local x runs
  // along the track, local y across it).
  ctx.fillStyle = '#39424e';
  ctx.fillRect(-8, -hw - 26, 16, 26); ctx.fillRect(-8, hw, 16, 26);
  ctx.fillStyle = '#e8b23a';
  ctx.fillRect(-11, -hw, 22, hw * 2);
  ctx.save();
  ctx.translate(0, 0); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#14171c';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('HARBOUR HAIRPINS', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawSkids(ctx, game) {
  for (const k of game.skids) {
    ctx.save();
    ctx.translate(k.x, k.y); ctx.rotate(k.angle);
    ctx.fillStyle = `rgba(10,10,12,${k.a})`;
    ctx.fillRect(-16, -9, 32, 5); ctx.fillRect(-16, 4, 32, 5);
    ctx.restore();
  }
}

function drawDust(ctx, game) {
  for (const d of game.dust) {
    ctx.fillStyle = `rgba(180,170,150,${0.35 * (d.life / d.max)})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSparks(ctx, game) {
  for (const s of game.sparks) {
    ctx.fillStyle = `rgba(255,${180 + Math.floor(Math.random() * 60)},40,${s.life / s.max})`;
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
}

function drawCar(ctx, car) {
  const def = car.def;
  const slideAngle = Math.atan2(car.slide, Math.max(60, Math.abs(car.speed))) * 0.85;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle + slideAngle);
  const L = def.len, W = def.wid;
  // Headlight cones — night racing reads at a glance.
  ctx.fillStyle = 'rgba(255,244,180,0.10)';
  ctx.beginPath();
  ctx.moveTo(L / 2, -W / 2 + 3); ctx.lineTo(L / 2 + 110, -W - 8);
  ctx.lineTo(L / 2 + 110, W + 8); ctx.lineTo(L / 2, W / 2 - 3);
  ctx.closePath(); ctx.fill();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 4, L, W, 8); ctx.fill();
  // Body.
  ctx.fillStyle = def.color;
  roundRect(ctx, -L / 2, -W / 2, L, W, 8); ctx.fill();
  ctx.strokeStyle = def.dark; ctx.lineWidth = 2.5;
  roundRect(ctx, -L / 2, -W / 2, L, W, 8); ctx.stroke();
  // Windshield, roof, rear window.
  ctx.fillStyle = '#10151d';
  roundRect(ctx, L * 0.12, -W / 2 + 3, L * 0.22, W - 6, 4); ctx.fill();
  ctx.fillStyle = def.dark;
  roundRect(ctx, -L * 0.16, -W / 2 + 4, L * 0.24, W - 8, 4); ctx.fill();
  // Racing stripe and number.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-L * 0.02, -3, L * 0.1, 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(def.no), -L * 0.04, 0);
  // Spoiler on the long cars, hatch cut on the short one.
  if (L >= 54) { ctx.fillStyle = def.dark; ctx.fillRect(-L / 2 - 3, -W / 2, 5, W); }
  // Headlights and taillights.
  ctx.fillStyle = '#fff7c0';
  ctx.fillRect(L / 2 - 2, -W / 2 + 2, 3, 6); ctx.fillRect(L / 2 - 2, W / 2 - 8, 3, 6);
  ctx.fillStyle = '#ff2e2e';
  ctx.fillRect(-L / 2 - 1, -W / 2 + 2, 3, 6); ctx.fillRect(-L / 2 - 1, W / 2 - 8, 3, 6);
  ctx.restore();
  // Player ring, so the eye finds its car in the pack.
  if (def.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, Math.max(L, W) * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', 0, -W / 2 - 16);
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSpeedLines(ctx, game) {
  const p = player(game);
  const s = Math.abs(p.speed) / p.def.top;
  if (s < 0.68 || game.state !== 'racing') return;
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.25 * s})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const y = (i * 97 + Math.floor(performance.now() / 16) * 7) % VIEW_H;
    const x = i % 2 === 0 ? 12 : VIEW_W - 62;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 50, y); ctx.stroke();
  }
  ctx.restore();
}

// ---- HUD: lap, position, speed, time, minimap — all off the road --------
function drawHUD(ctx, game) {
  const p = player(game);
  ctx.textBaseline = 'alphabetic';
  if (game.state === 'title') { drawTitle(ctx, game); return; }

  // Lap + position, top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  roundRect(ctx, 18, 16, 208, 92, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, RACE.laps)}/${RACE.laps}`, 34, 52);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = p.lap >= RACE.laps ? '#e8b23a' : '#9fe8df';
  ctx.fillText(`P${playerPosition(game)} / ${game.cars.length}`, 34, 84);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c8d2dc';
  ctx.fillText(`BEST ${fmtTime(p.bestLapMs)}`, 120, 84);

  // Minimap + race time, top-right.
  drawMinimap(ctx, game, VIEW_W - 248, 16, 230, 150);
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  roundRect(ctx, VIEW_W - 248, 176, 230, 40, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtTime(game.timeMs), VIEW_W - 133, 205);

  // Speed readout, bottom-right.
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  roundRect(ctx, VIEW_W - 228, VIEW_H - 96, 210, 80, 10); ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(String(speedKmh(p)), VIEW_W - 76, VIEW_H - 34);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#9fe8df';
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 34);

  // Controls hint, bottom-left.
  ctx.textAlign = 'left';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,228,236,0.85)';
  ctx.fillText('↑/W throttle · ↓/S brake · ←/→ steer · SPACE handbrake · R restart', 20, VIEW_H - 22);

  // Countdown lights, top-centre — the start that feels like a start.
  if (game.state === 'countdown') {
    const lit = Math.min(3, Math.floor(game.countdownMs / 1000) + 1);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(VIEW_W / 2 - 52 + i * 52, 56, 20, 0, Math.PI * 2);
      ctx.fillStyle = i < lit ? '#ff2e2e' : '#3a2020';
      ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
  // Centre messages (GO!, LAP 2, FINAL LAP, FINISH).
  if (game.message && game.timeMs < game.messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(8,12,18,0.6)';
    const w = ctx.measureText(game.message).width + 48;
    roundRect(ctx, VIEW_W / 2 - w / 2, 150, w, 66, 12); ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.fillText(game.message, VIEW_W / 2, 197);
  }
  if (game.state === 'finished') {
    ctx.textAlign = 'center';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#dfe6ec';
    ctx.fillText('Press ENTER or click to race again', VIEW_W / 2, 250);
    drawStandingsPanel(ctx, game);
  }
}

function drawMinimap(ctx, game, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  const sx = (w - 24) / 2600, sy = (h - 24) / 1800, s = Math.min(sx, sy);
  const ox = x + 12, oy = y + 12;
  ctx.strokeStyle = '#8a94a0'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  game.track.samples.forEach((pt, i) => {
    const px = ox + pt.x * s, py = oy + pt.y * s;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  // Start line tick.
  const s0 = game.track.samples[0];
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + s0.x * s - 6, oy + s0.y * s); ctx.lineTo(ox + s0.x * s + 6, oy + s0.y * s); ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car.def.color;
    ctx.beginPath(); ctx.arc(ox + car.x * s, oy + car.y * s, car.def.isPlayer ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    if (car.def.isPlayer) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  ctx.fillStyle = '#c8d2dc';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOUR — 3 LAPS', x + 12, y + h - 8);
}

function drawStandingsPanel(ctx, game) {
  const rows = standings(game);
  ctx.fillStyle = 'rgba(8,12,18,0.8)';
  roundRect(ctx, VIEW_W / 2 - 190, 290, 380, 40 + rows.length * 30, 12); ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px system-ui, sans-serif';
  rows.forEach((car, i) => {
    const y = 322 + i * 30;
    ctx.fillStyle = car.def.color;
    ctx.fillRect(VIEW_W / 2 - 170, y - 13, 14, 14);
    ctx.fillStyle = '#fff';
    ctx.fillText(`${i + 1}. ${car.def.name}`, VIEW_W / 2 - 148, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? fmtTime(car.finishMs) : `LAP ${car.lap}`, VIEW_W / 2 + 170, y);
    ctx.textAlign = 'left';
  });
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,10,16,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#17c3b2';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('HARBOUR HAIRPINS', VIEW_W / 2, 220);
  ctx.fillStyle = '#e8b23a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('NIGHT STREET CIRCUIT · CONTAINER TERMINAL 7', VIEW_W / 2, 262);
  ctx.fillStyle = '#dfe6ec';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('3 laps · 4 cars · brake early, drift the hairpins, hold the lead', VIEW_W / 2, 320);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO START', VIEW_W / 2, 400);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#9fb0bf';
  ctx.fillText('↑/W throttle · ↓/S brake · ←/→ steer · SPACE handbrake · R restart · M mute', VIEW_W / 2, 448);
  ctx.fillText('Beat the field: the rivals rubber-band, so nobody ever runs away with it.', VIEW_W / 2, 480);
}

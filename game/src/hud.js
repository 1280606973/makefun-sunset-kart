// Heads-up display and full-screen panels: position, laps, timing, minimap,
// standings, boost meter, countdown lights, title and results screens.

import { VIEW_W, VIEW_H, TOTAL_LAPS, fmtTime, clamp } from './config.js';
import { roundRect } from './render.js';

const INK = '#fff7e8';
const PANEL = 'rgba(29,18,51,0.66)';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,231,201,0.35)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
}

function text(ctx, str, x, y, size, weight = 800, color = INK, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}

export function drawHud(ctx, game) {
  const p = game.player;
  // Position + lap, top left.
  panel(ctx, 22, 20, 218, 104);
  text(ctx, ordinal(game.position), 44, 62, 56, 900);
  text(ctx, `of ${game.racers.length}`, 152, 74, 21, 700, '#ffd9a8');
  text(ctx, `LAP ${Math.min(p.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 44, 104, 24, 800, '#7bed9f');

  // Timing, top centre.
  panel(ctx, VIEW_W / 2 - 170, 20, 340, 76);
  text(ctx, fmtTime(game.raceTime), VIEW_W / 2, 48, 36, 900, INK, 'center');
  const lapInfo = p.bestLap ? `BEST ${fmtTime(p.bestLap)}` : 'BEST --:--.-';
  text(ctx, `${lapInfo}   LAP ${fmtTime(game.lapTime)}`, VIEW_W / 2, 80, 17, 700, '#ffd9a8', 'center');

  drawStandings(ctx, game);
  drawMinimap(ctx, game);
  drawSpeedo(ctx, game);
  drawBoostMeter(ctx, game);

  if (game.message && game.messageT > 0) {
    const a = clamp(game.messageT, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, game.message, VIEW_W / 2, 168, 44, 900, '#ffe74c', 'center');
    ctx.restore();
  }
  if (game.wrongWay) {
    text(ctx, 'WRONG WAY!', VIEW_W / 2, 220, 40, 900, '#ff5964', 'center');
  }
}

function drawStandings(ctx, game) {
  const rows = game.standings;
  const w = 196, rowH = 27, h = rows.length * rowH + 34;
  panel(ctx, VIEW_W - w - 22, 20, w, h);
  text(ctx, 'STANDINGS', VIEW_W - w - 2, 40, 15, 800, '#ffd9a8');
  rows.forEach((r, i) => {
    const y = 68 + i * rowH;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(247,183,49,0.32)';
      roundRect(ctx, VIEW_W - w - 14, y - 12, w - 16, 24, 7);
      ctx.fill();
    }
    ctx.fillStyle = r.style.body;
    ctx.beginPath(); ctx.arc(VIEW_W - w + 8, y, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}`, VIEW_W - w + 26, y, 17, 800, '#ffd9a8');
    text(ctx, r.style.name, VIEW_W - w + 50, y, 17, 800);
    if (r.finished) text(ctx, fmtTime(r.finishTime), VIEW_W - 34, y, 14, 700, '#7bed9f', 'right');
  });
}

function drawMinimap(ctx, game) {
  const w = 196, h = 168, x = VIEW_W - w - 22, y = VIEW_H - h - 22;
  panel(ctx, x, y, w, h);
  text(ctx, 'COAST CIRCUIT', x + 16, y + 22, 14, 800, '#ffd9a8');
  const pts = game.outline;
  const px = p => x + 18 + p.x * (w - 36);
  const py = p => y + 36 + p.y * (h - 52);
  ctx.strokeStyle = 'rgba(255,247,232,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p)); });
  ctx.closePath(); ctx.stroke();
  // Start line marker.
  ctx.fillStyle = '#ffe74c';
  ctx.fillRect(px(pts[0]) - 5, py(pts[0]) - 2, 10, 4);
  for (const r of game.racers) {
    const idx = Math.floor(((r.progress % game.track.length) + game.track.length) % game.track.length / game.track.length * pts.length) % pts.length;
    const p = pts[idx];
    ctx.fillStyle = r.style.body;
    ctx.strokeStyle = r.isPlayer ? '#fff' : 'rgba(29,18,51,0.7)';
    ctx.lineWidth = r.isPlayer ? 2.6 : 1.4;
    ctx.beginPath(); ctx.arc(px(p), py(p), r.isPlayer ? 6.5 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

function drawSpeedo(ctx, game) {
  const kmh = Math.round(Math.abs(game.player.speed) / game.maxSpeed * 168);
  panel(ctx, 22, VIEW_H - 128, 218, 106);
  text(ctx, String(kmh), 44, VIEW_H - 84, 58, 900);
  text(ctx, 'km/h', 158, VIEW_H - 66, 20, 700, '#ffd9a8');
  // Speed bar
  const ratio = clamp(Math.abs(game.player.speed) / (game.maxSpeed * 1.45), 0, 1);
  ctx.fillStyle = 'rgba(255,247,232,0.18)';
  roundRect(ctx, 44, VIEW_H - 44, 174, 12, 6); ctx.fill();
  const g = ctx.createLinearGradient(44, 0, 218, 0);
  g.addColorStop(0, '#7bed9f'); g.addColorStop(0.7, '#ffe74c'); g.addColorStop(1, '#ff5964');
  ctx.fillStyle = g;
  if (ratio > 0.01) { roundRect(ctx, 44, VIEW_H - 44, 174 * ratio, 12, 6); ctx.fill(); }
}

function drawBoostMeter(ctx, game) {
  const p = game.player;
  const x = VIEW_W / 2 - 170, y = VIEW_H - 58, w = 340;
  panel(ctx, x, y, w, 40, 14);
  text(ctx, '★', x + 26, y + 21, 24, 900, '#ffd32a', 'center');
  text(ctx, `x ${p.stars}`, x + 58, y + 21, 20, 800);
  ctx.fillStyle = 'rgba(255,247,232,0.18)';
  roundRect(ctx, x + 116, y + 13, 128, 14, 7); ctx.fill();
  const ratio = clamp(p.boostMeter / 100, 0, 1);
  if (ratio > 0.01) {
    ctx.fillStyle = p.boostTime > 0 ? '#40e0ff' : '#ffd32a';
    roundRect(ctx, x + 116, y + 13, 128 * ratio, 14, 7); ctx.fill();
  }
  text(ctx, p.boostMeter >= 25 ? 'SPACE = BOOST' : 'GET STARS', x + w - 14, y + 21, 15, 800,
    p.boostMeter >= 25 ? '#7bed9f' : '#ffd9a8', 'right');
}

export function drawCountdown(ctx, game) {
  const t = game.countdown; // 3.6 -> 0
  const stage = Math.ceil(t - 0.6);
  // Light gantry
  panel(ctx, VIEW_W / 2 - 150, 118, 300, 92, 20);
  for (let i = 0; i < 3; i++) {
    const lit = stage <= 3 - i && t > 0.6;
    const go = t <= 0.6;
    ctx.fillStyle = go ? '#2ed573' : lit ? '#ff4757' : 'rgba(255,247,232,0.22)';
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 82 + i * 82, 164, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 92 + i * 82, 152, 10, 0, Math.PI * 2); ctx.fill();
  }
  const label = t <= 0.6 ? 'GO!' : String(clamp(stage, 1, 3));
  text(ctx, label, VIEW_W / 2, 292, 104, 900, t <= 0.6 ? '#2ed573' : '#ffe74c', 'center');
  text(ctx, 'Hold ↑ to launch — stars and blue pads give boost', VIEW_W / 2, 356, 22, 700, INK, 'center');
}

export function drawTitle(ctx, game, time) {
  // Dim the grid scene behind the panel a touch.
  ctx.fillStyle = 'rgba(27,16,48,0.34)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const bob = Math.sin(time * 2.2) * 5;
  text(ctx, 'SUNSET COAST', VIEW_W / 2, 128 + bob, 86, 900, '#ffe74c', 'center');
  text(ctx, 'KART GRAND PRIX', VIEW_W / 2, 204 + bob, 86, 900, '#fff7e8', 'center');
  text(ctx, '8 karts · 3 laps · stars, boost pads and a coastal sunset', VIEW_W / 2, 262, 25, 700, '#ffd9a8', 'center');

  panel(ctx, VIEW_W / 2 - 330, 308, 660, 252, 22);
  const lines = [
    ['↑ / W', 'accelerate'], ['↓ / S', 'brake'], ['← → / A D', 'steer'],
    ['SPACE', 'spend boost meter'], ['P', 'pause'], ['R', 'restart race'], ['M', 'mute'],
  ];
  lines.forEach(([key, what], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = VIEW_W / 2 - 300 + col * 330;
    const y = 352 + row * 48;
    ctx.fillStyle = 'rgba(255,247,232,0.14)';
    roundRect(ctx, x, y - 19, 118, 38, 9); ctx.fill();
    text(ctx, key, x + 59, y, 19, 800, '#ffe74c', 'center');
    text(ctx, what, x + 132, y, 20, 700);
  });
  text(ctx, 'Grab ★ stars to fill boost. Blue pads launch you. Grass and sand slow you down.',
    VIEW_W / 2, 532, 19, 700, '#ffd9a8', 'center');

  const pulse = 0.72 + Math.sin(time * 4) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  panel(ctx, VIEW_W / 2 - 230, 592, 460, 66, 18);
  text(ctx, 'PRESS ENTER OR TAP TO RACE', VIEW_W / 2, 626, 27, 900, '#7bed9f', 'center');
  ctx.restore();
  void game;
}

export function drawResults(ctx, game) {
  ctx.fillStyle = 'rgba(27,16,48,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const place = game.finalPosition;
  const headline = place === 1 ? '🏆 CHAMPION!' : place <= 3 ? 'PODIUM FINISH!' : 'RACE COMPLETE';
  text(ctx, headline, VIEW_W / 2, 104, 62, 900, '#ffe74c', 'center');
  text(ctx, `You finished ${ordinal(place)} of ${game.racers.length} · best lap ${fmtTime(game.player.bestLap)} · ★ x ${game.player.stars}`,
    VIEW_W / 2, 152, 24, 700, INK, 'center');

  const w = 560, rowH = 46, x = VIEW_W / 2 - w / 2, y = 190;
  panel(ctx, x, y, w, game.standings.length * rowH + 28, 20);
  game.standings.forEach((r, i) => {
    const ry = y + 38 + i * rowH;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(247,183,49,0.34)';
      roundRect(ctx, x + 14, ry - 20, w - 28, 40, 10); ctx.fill();
    }
    text(ctx, ordinal(i + 1), x + 58, ry, 24, 900, i === 0 ? '#ffe74c' : INK, 'center');
    ctx.fillStyle = r.style.body;
    ctx.beginPath(); ctx.arc(x + 112, ry, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, r.style.name, x + 142, ry, 25, 800);
    text(ctx, r.finished ? fmtTime(r.finishTime) : 'DNF', x + w - 40, ry, 23, 700, '#ffd9a8', 'right');
  });
  text(ctx, 'PRESS R OR TAP TO RACE AGAIN', VIEW_W / 2, y + game.standings.length * rowH + 66, 24, 900, '#7bed9f', 'center');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(27,16,48,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 30, 72, 900, '#ffe74c', 'center');
  text(ctx, 'P to resume · R to restart', VIEW_W / 2, VIEW_H / 2 + 34, 25, 700, INK, 'center');
}

// On-screen touch controls; returns the button rects for input hit-testing.
export function drawTouchButtons(ctx, input) {
  const buttons = [
    { id: 'left', x: 26, y: VIEW_H - 252, w: 96, h: 96, label: '◀' },
    { id: 'right', x: 140, y: VIEW_H - 252, w: 96, h: 96, label: '▶' },
    { id: 'down', x: VIEW_W - 252, y: VIEW_H - 252, w: 96, h: 96, label: '▼' },
    { id: 'up', x: VIEW_W - 138, y: VIEW_H - 252, w: 112, h: 96, label: '▲' },
    { id: 'boost', x: VIEW_W - 138, y: VIEW_H - 372, w: 112, h: 96, label: '★' },
  ];
  const touch = input.touch || {};
  for (const b of buttons) {
    ctx.fillStyle = touch[b.id] ? 'rgba(247,183,49,0.55)' : 'rgba(29,18,51,0.42)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,231,201,0.4)';
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 20); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 42, 900, INK, 'center');
  }
  return buttons;
}

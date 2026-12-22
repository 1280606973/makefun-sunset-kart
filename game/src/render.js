// All canvas drawing: sunset sky, pseudo-3D road, roadside sprites and karts.
// The renderer is stateless apart from parallax offsets the game feeds it.

import { VIEW_W, VIEW_H, ROAD_W, PALETTE, clamp } from './config.js';

export function drawSky(ctx, skyOffset, hillOffset, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.45, PALETTE.skyMid);
  g.addColorStop(0.78, PALETTE.skyLow);
  g.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Sun with a soft halo, drifting slowly against the steering parallax.
  const sunX = VIEW_W * 0.68 - (skyOffset % VIEW_W) * 0.25;
  const sunY = VIEW_H * 0.40;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  halo.addColorStop(0, 'rgba(255,217,122,0.85)');
  halo.addColorStop(0.35, 'rgba(255,150,90,0.35)');
  halo.addColorStop(1, 'rgba(255,120,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
  // Retro sun stripes near the horizon.
  ctx.fillStyle = 'rgba(142,59,110,0.55)';
  for (let i = 0; i < 4; i++) ctx.fillRect(sunX - 64, sunY + 18 + i * 13, 128, 3 + i * 1.6);

  drawClouds(ctx, skyOffset, time);
  drawHills(ctx, hillOffset, VIEW_H * 0.50, 74, PALETTE.hillFar, 0.35);
  drawHills(ctx, hillOffset * 1.7, VIEW_H * 0.545, 52, PALETTE.hillNear, 0.6);

  // Sea band on the horizon with a glitter path under the sun.
  ctx.fillStyle = PALETTE.sea;
  ctx.fillRect(0, VIEW_H * 0.545, VIEW_W, VIEW_H * 0.075);
  ctx.fillStyle = 'rgba(255,190,110,0.5)';
  for (let i = 0; i < 26; i++) {
    const y = VIEW_H * 0.55 + (i % 6) * 8 + Math.sin(time * 2 + i) * 1.5;
    const w = 18 + ((i * 37) % 46);
    const x = sunX - 90 + ((i * 53) % 180) - w / 2;
    ctx.fillRect(x, y, w, 2.4);
  }
  ctx.fillStyle = 'rgba(63,182,178,0.35)';
  for (let i = 0; i < 18; i++) {
    const x = ((i * 211 + time * 14) % (VIEW_W + 80)) - 40;
    ctx.fillRect(x, VIEW_H * 0.555 + (i % 5) * 9, 34, 2);
  }
}

function drawClouds(ctx, offset, time) {
  ctx.fillStyle = 'rgba(255,205,190,0.5)';
  const clouds = [[0.12, 0.14, 1.1], [0.38, 0.09, 0.8], [0.58, 0.2, 1.3], [0.85, 0.12, 0.95], [0.25, 0.27, 0.7], [0.95, 0.3, 0.75]];
  for (const [fx, fy, s] of clouds) {
    let x = (fx * VIEW_W - offset * 0.12 - time * 4) % (VIEW_W + 320);
    if (x < -160) x += VIEW_W + 320;
    const y = fy * VIEW_H;
    ctx.beginPath();
    ctx.ellipse(x, y, 74 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 44 * s, y + 5 * s, 52 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 48 * s, y + 6 * s, 46 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // A few distant birds.
  ctx.strokeStyle = 'rgba(45,27,78,0.8)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) {
    const x = ((i * 263 + time * 22) % (VIEW_W + 120)) - 60;
    const y = 96 + (i % 3) * 34 + Math.sin(time * 3 + i * 2) * 5;
    const flap = Math.sin(time * 9 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(x - 11, y + flap); ctx.quadraticCurveTo(x, y - 4, x, y);
    ctx.quadraticCurveTo(x, y - 4, x + 11, y + flap);
    ctx.stroke();
  }
}

function drawHills(ctx, offset, baseY, amp, color, par) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY + amp);
  for (let x = 0; x <= VIEW_W; x += 16) {
    const t = (x + offset * par) * 0.004;
    const y = baseY - Math.abs(Math.sin(t)) * amp - Math.sin(t * 2.7) * amp * 0.22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, baseY + amp);
  ctx.closePath();
  ctx.fill();
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

// One road slice: ground bands, rumble strips, asphalt, lane dashes, boost chevrons.
export function drawSegment(ctx, seg, x1, y1, w1, x2, y2, w2) {
  const c = seg.color;
  const r1 = w1 / 7, r2 = w2 / 7;
  const l1 = w1 / 38, l2 = w2 / 38;
  // Ground: grass everywhere, with a sand shoulder on the sea side (right).
  ctx.fillStyle = c ? PALETTE.grassA : PALETTE.grassB;
  ctx.fillRect(0, y2, VIEW_W, y1 - y2);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1 + r1 + w1 * 1.15, y1,
    x2 + w2 + r2 + w2 * 1.15, y2, x2 + w2 + r2, y2, c ? PALETTE.sandA : PALETTE.sandB);
  // Shoreline foam where sand meets the road's right shoulder on some bands.
  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, c ? PALETTE.rumbleA : PALETTE.rumbleB);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, c ? PALETTE.rumbleA : PALETTE.rumbleB);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, c ? PALETTE.roadA : PALETTE.roadB);
  if (seg.boostPad) {
    // Glowing chevrons across the pad.
    polygon(ctx, x1 - w1 * 0.72, y1, x1 + w1 * 0.72, y1, x2 + w2 * 0.72, y2, x2 - w2 * 0.72, y2, 'rgba(64,224,255,0.55)');
    polygon(ctx, x1 - w1 * 0.4, y1, x1, y1 - (y1 - y2) * 0.4, x1 + w1 * 0.4, y1, x1, y1, '#e8fbff');
  } else if (c) {
    // Lane dashes at thirds.
    for (const f of [-0.34, 0.34]) {
      polygon(ctx, x1 + w1 * f - l1, y1, x1 + w1 * f + l1, y1, x2 + w2 * f + l2, y2, x2 + w2 * f - l2, y2, PALETTE.lane);
    }
  }
  // Start/finish chequer band is drawn by the game as a special segment flag.
  if (seg.finishLine) {
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const f1 = -1 + (i * 2) / cells, f2 = -1 + ((i + 1) * 2) / cells;
      polygon(ctx, x1 + w1 * f1, y1, x1 + w1 * f2, y1, x2 + w2 * f2, y2, x2 + w2 * f1, y2,
        i % 2 ? '#f7f3e9' : '#22202b');
    }
  }
  if (seg.fog > 0.02) {
    ctx.fillStyle = hexA(PALETTE.fog, clamp(seg.fog, 0, 0.92));
    ctx.fillRect(0, y2, VIEW_W, y1 - y2);
  }
}

export function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

// Roadside sprites, drawn as simple vector shapes scaled by perspective.
export function drawSprite(ctx, sprite, destX, destY, scale, roadW) {
  const s = scale * roadW * sprite.scale;
  if (s < 2) return;
  const kind = sprite.kind;
  ctx.save();
  ctx.translate(destX, destY);
  if (kind === 'palm') drawPalm(ctx, s);
  else if (kind === 'lamp') drawLamp(ctx, s);
  else if (kind === 'rock') drawRock(ctx, s);
  else if (kind === 'bush') drawBush(ctx, s);
  else if (kind === 'sign') drawSign(ctx, s);
  else if (kind === 'flag') drawFlag(ctx, s);
  else if (kind === 'umbrella') drawUmbrella(ctx, s);
  else if (kind === 'mast') drawMast(ctx, s);
  else if (kind === 'billboard') drawBillboard(ctx, s, sprite.text || 'SUNSET GP');
  ctx.restore();
}

function drawPalm(ctx, s) {
  const h = s * 2.6;
  ctx.strokeStyle = '#7a4a2b';
  ctx.lineWidth = Math.max(1.5, s * 0.09);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.22, -h * 0.55, s * 0.38, -h); ctx.stroke();
  ctx.strokeStyle = '#1e7a4f';
  ctx.lineWidth = Math.max(1.2, s * 0.07);
  for (let i = 0; i < 7; i++) {
    const a = -0.25 - i * 0.42;
    ctx.beginPath();
    ctx.moveTo(s * 0.38, -h);
    ctx.quadraticCurveTo(s * 0.38 + Math.cos(a) * s * 0.75, -h + Math.sin(a) * s * 0.55 - s * 0.18,
      s * 0.38 + Math.cos(a) * s * 1.25, -h + Math.sin(a) * s * 0.8 + s * 0.35);
    ctx.stroke();
  }
  ctx.fillStyle = '#5d3a1a';
  ctx.beginPath(); ctx.arc(s * 0.34, -h + s * 0.06, s * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.46, -h + s * 0.1, s * 0.09, 0, Math.PI * 2); ctx.fill();
}

function drawLamp(ctx, s) {
  const h = s * 2.3;
  ctx.strokeStyle = '#33304a';
  ctx.lineWidth = Math.max(1.4, s * 0.07);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h); ctx.lineTo(s * 0.4, -h); ctx.stroke();
  const glow = ctx.createRadialGradient(s * 0.44, -h, 1, s * 0.44, -h, s * 0.55);
  glow.addColorStop(0, 'rgba(255,230,160,0.9)');
  glow.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(s * 0.44, -h, s * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff2c0';
  ctx.beginPath(); ctx.arc(s * 0.44, -h, s * 0.11, 0, Math.PI * 2); ctx.fill();
}

function drawRock(ctx, s) {
  ctx.fillStyle = '#6e6284';
  ctx.beginPath();
  ctx.moveTo(-s * 0.7, 0); ctx.lineTo(-s * 0.45, -s * 0.55); ctx.lineTo(s * 0.1, -s * 0.8);
  ctx.lineTo(s * 0.65, -s * 0.4); ctx.lineTo(s * 0.75, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8578a0';
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, -s * 0.55); ctx.lineTo(s * 0.1, -s * 0.8); ctx.lineTo(s * 0.3, -s * 0.3);
  ctx.lineTo(-s * 0.15, -s * 0.25); ctx.closePath(); ctx.fill();
}

function drawBush(ctx, s) {
  ctx.fillStyle = '#1e7a4f';
  for (const [x, y, r] of [[-0.4, -0.3, 0.42], [0, -0.5, 0.52], [0.42, -0.32, 0.4]]) {
    ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff8fab';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(((-0.4 + i * 0.2) * s), (-0.55 - (i % 2) * 0.18) * s, s * 0.07, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSign(ctx, s) {
  ctx.fillStyle = '#4a4458';
  ctx.fillRect(-s * 0.05, -s * 1.15, s * 0.1, s * 1.15);
  ctx.fillStyle = '#e8452c';
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, -s * 1.5); ctx.lineTo(s * 0.42, -s * 1.5); ctx.lineTo(s * 0.42, -s * 1.08);
  ctx.lineTo(-s * 0.42, -s * 1.08); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.max(6, s * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('>', 0, -s * 1.29);
}

function drawFlag(ctx, s) {
  const h = s * 2.5;
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = Math.max(1.4, s * 0.06);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h); ctx.stroke();
  const cell = s * 0.22;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#22202b' : '#f7f3e9';
    ctx.fillRect(c * cell, -h + r * cell, cell, cell);
  }
}

function drawUmbrella(ctx, s) {
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = Math.max(1.2, s * 0.05);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.14, -s * 1.25); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f7f3e9' : '#e8452c';
    ctx.beginPath();
    ctx.moveTo(s * 0.14, -s * 1.42);
    const a1 = Math.PI + (i / 6) * Math.PI, a2 = Math.PI + ((i + 1) / 6) * Math.PI;
    ctx.lineTo(s * 0.14 + Math.cos(a1) * s * 0.95, -s * 1.25 + Math.sin(a1) * s * 0.34);
    ctx.lineTo(s * 0.14 + Math.cos(a2) * s * 0.95, -s * 1.25 + Math.sin(a2) * s * 0.34);
    ctx.closePath(); ctx.fill();
  }
}

function drawMast(ctx, s) {
  const h = s * 2.9;
  ctx.strokeStyle = '#5d4a6e';
  ctx.lineWidth = Math.max(1.2, s * 0.05);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -h); ctx.stroke();
  ctx.fillStyle = 'rgba(247,243,233,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, -h); ctx.lineTo(s * 0.85, -s * 0.35); ctx.lineTo(0, -s * 0.35); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3867d6';
  ctx.beginPath();
  ctx.moveTo(-s * 0.75, -s * 0.22); ctx.lineTo(s * 0.85, -s * 0.22); ctx.lineTo(s * 0.6, 0); ctx.lineTo(-s * 0.5, 0);
  ctx.closePath(); ctx.fill();
}

function drawBillboard(ctx, s, text) {
  const w = s * 2.5, h = s * 1.15, top = -s * 2.05;
  ctx.fillStyle = '#3d3752';
  ctx.fillRect(-w * 0.34, top + h, s * 0.14, s * 0.95);
  ctx.fillRect(w * 0.24, top + h, s * 0.14, s * 0.95);
  const g = ctx.createLinearGradient(0, top, 0, top + h);
  g.addColorStop(0, '#ff7e5f'); g.addColorStop(1, '#c73e7c');
  ctx.fillStyle = g;
  roundRect(ctx, -w / 2, top, w, h, s * 0.12); ctx.fill();
  ctx.strokeStyle = '#ffe9c9';
  ctx.lineWidth = Math.max(1.4, s * 0.06);
  roundRect(ctx, -w / 2, top, w, h, s * 0.12); ctx.stroke();
  ctx.fillStyle = '#fff7e8';
  ctx.font = `900 ${Math.max(7, s * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, top + h / 2);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A kart seen from behind: wide rear tyres, bodywork, spoiler, driver and helmet.
// `w` is the on-screen width; steer leans the kart, boost adds exhaust flames.
export function drawKart(ctx, x, y, w, style, opts = {}) {
  const { steer = 0, boost = 0, bounce = 0, label = null, alpha = 1 } = opts;
  const h = w * 0.62;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + bounce);
  ctx.rotate(steer * 0.055);
  // Shadow
  ctx.fillStyle = 'rgba(20,12,34,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  // Rear tyres
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1d1b26';
    roundRect(ctx, side * w * 0.5 - w * 0.13, -h * 0.52, w * 0.26, h * 0.52, w * 0.07); ctx.fill();
    ctx.fillStyle = '#3a3648';
    roundRect(ctx, side * w * 0.5 - w * 0.09, -h * 0.44, w * 0.18, h * 0.36, w * 0.05); ctx.fill();
    ctx.fillStyle = style.trim;
    ctx.beginPath(); ctx.arc(side * w * 0.5, -h * 0.26, w * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  // Body
  const bodyG = ctx.createLinearGradient(0, -h * 0.78, 0, -h * 0.1);
  bodyG.addColorStop(0, style.body);
  bodyG.addColorStop(1, shade(style.body, -34));
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.1);
  ctx.quadraticCurveTo(-w * 0.46, -h * 0.52, -w * 0.3, -h * 0.62);
  ctx.lineTo(w * 0.3, -h * 0.62);
  ctx.quadraticCurveTo(w * 0.46, -h * 0.52, w * 0.42, -h * 0.1);
  ctx.closePath(); ctx.fill();
  // Racing stripe and number roundel
  ctx.fillStyle = style.trim;
  ctx.fillRect(-w * 0.07, -h * 0.62, w * 0.14, h * 0.5);
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath(); ctx.arc(0, -h * 0.34, w * 0.115, 0, Math.PI * 2); ctx.fill();
  if (w > 60) {
    ctx.fillStyle = '#2d2440';
    ctx.font = `900 ${w * 0.13}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.number ?? ''), 0, -h * 0.335);
  }
  // Exhaust flames
  if (boost > 0) {
    for (const fx of [-0.3, 0.3]) {
      const fl = w * (0.2 + boost * 0.22) * (0.85 + Math.random() * 0.3);
      const fg = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      fg.addColorStop(0, 'rgba(140,240,255,0.95)');
      fg.addColorStop(0.45, 'rgba(64,160,255,0.75)');
      fg.addColorStop(1, 'rgba(64,80,255,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(w * fx - w * 0.07, -h * 0.18);
      ctx.lineTo(w * fx + w * 0.07, -h * 0.18);
      ctx.lineTo(w * fx, -h * 0.18 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // Seat back and driver shoulders
  ctx.fillStyle = '#2d2440';
  roundRect(ctx, -w * 0.2, -h * 0.86, w * 0.4, h * 0.34, w * 0.08); ctx.fill();
  ctx.fillStyle = shade(style.body, 18);
  ctx.beginPath(); ctx.ellipse(0, -h * 0.78, w * 0.19, h * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  // Arms to the wheel
  ctx.strokeStyle = shade(style.body, 18);
  ctx.lineWidth = Math.max(2, w * 0.055);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15, -h * 0.8);
    ctx.quadraticCurveTo(side * w * 0.3, -h * 0.72, side * w * 0.24, -h * 0.6);
    ctx.stroke();
  }
  // Helmet with visor stripe
  const helmY = -h * 1.02;
  ctx.fillStyle = style.helmet;
  ctx.beginPath(); ctx.arc(0, helmY, w * 0.165, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = style.body;
  ctx.beginPath(); ctx.arc(0, helmY, w * 0.165, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = style.trim;
  ctx.fillRect(-w * 0.035, helmY - w * 0.165, w * 0.07, w * 0.2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-w * 0.06, helmY - w * 0.07, w * 0.045, w * 0.075, -0.5, 0, Math.PI * 2); ctx.fill();
  // Spoiler on struts
  ctx.fillStyle = '#2d2440';
  ctx.fillRect(-w * 0.28, -h * 0.62, w * 0.06, h * 0.2);
  ctx.fillRect(w * 0.22, -h * 0.62, w * 0.06, h * 0.2);
  ctx.fillStyle = style.trim;
  roundRect(ctx, -w * 0.44, -h * 0.74, w * 0.88, h * 0.12, w * 0.04); ctx.fill();
  ctx.fillStyle = shade(style.trim, -26);
  ctx.fillRect(-w * 0.44, -h * 0.66, w * 0.88, h * 0.04);
  ctx.restore();

  if (label && w > 44) {
    ctx.save();
    ctx.font = `800 ${clamp(w * 0.16, 11, 21)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(29,18,51,0.72)';
    roundRect(ctx, x - tw / 2, y - h * 1.32 - 24, tw, 24, 8); ctx.fill();
    ctx.fillStyle = '#fff7e8';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - h * 1.32 - 11);
    ctx.restore();
  }
}

// A floating golden star pickup, spinning and bobbing.
export function drawStar(ctx, x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  const squash = 0.35 + Math.abs(Math.cos(spin)) * 0.65;
  ctx.scale(squash, 1);
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.1);
  glow.addColorStop(0, 'rgba(255,220,110,0.75)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd32a';
  ctx.strokeStyle = '#e09f00';
  ctx.lineWidth = Math.max(1.4, r * 0.12);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-r * 0.22, -r * 0.3, r * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
